import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import ExcelJS from 'exceljs';
  import { and, eq } from 'drizzle-orm';
  
  import { DatabaseService } from '../database/database.service';
  
  import {
    campaignApplications,
    campaignPositions,
    campaigns,
    campaignTasks,
    taskAssignments,
    users,
  } from '../database/schema';
  
  import { OrganizationAuthorizationService } from '../organizations/organization-authorization.service';
  
  import { ORGANIZATION_PERMISSIONS } from '../organizations/organization-permissions';
  
  export type ParsedAssignmentImportRow = {
    rowNumber: number;
  
    taskCode: string;
    taskTitle: string;
  
    volunteerEmail: string;
    volunteerName: string;
  
    positionName: string;
  
    scheduledStartAt: string;
    scheduledEndAt: string;
  
    workLocation: string;
    assignmentNote: string;
  };
  
  export type AssignmentImportRowResult = {
    row: number;
  
    status:
      | 'READY'
      | 'SUCCESS'
      | 'FAILED';
  
    taskCode?: string;
    volunteerEmail?: string;
  
    assignmentId?: string;
  
    code?: string;
    message?: string;
  };
  
  @Injectable()
  export class TaskAssignmentImportService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization:
        OrganizationAuthorizationService,
    ) {}
  
    /*
     * Entry point nhận file Excel.
     */
    async importExcel(
      requestingUserId: string,
      campaignId: string,
      buffer: Buffer,
      preview: boolean,
    ) {
      const rows =
        await this.parseWorkbook(
          buffer,
        );
  
      return this.importRows(
        requestingUserId,
        campaignId,
        rows,
        preview,
      );
    }
  
    async importRows(
      requestingUserId: string,
      campaignId: string,
      rows: ParsedAssignmentImportRow[],
      preview: boolean,
    ) {
      /*
       * =========================================================
       * 1. CAMPAIGN + PERMISSION
       * =========================================================
       */
  
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      if (
        campaign.status !== 'PUBLISHED'
        && campaign.status !== 'ONGOING'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_NOT_ASSIGNABLE',
  
          message:
            'Chiến dịch hiện không thể phân công công việc.',
        });
      }
  
      /*
       * Campaign PUBLISHED/ONGOING phải có đủ lịch.
       *
       * Đồng thời giúp TypeScript biết startAt/endAt
       * không còn null ở các đoạn phía dưới.
       */
      if (
        !campaign.startAt
        || !campaign.endAt
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_SCHEDULE_MISSING',
  
          message:
            'Chiến dịch chưa có đầy đủ thời gian bắt đầu và kết thúc.',
        });
      }
  
      const campaignStartAt =
        campaign.startAt;
  
      const campaignEndAt =
        campaign.endAt;
  
      if (
        rows.length === 0
      ) {
        throw new BadRequestException({
          code:
            'ASSIGNMENT_IMPORT_EMPTY',
  
          message:
            'File Excel không có dữ liệu phân công.',
        });
      }
  
      if (
        rows.length > 500
      ) {
        throw new BadRequestException({
          code:
            'ASSIGNMENT_IMPORT_TOO_MANY_ROWS',
  
          message:
            'Mỗi lần chỉ được import tối đa 500 dòng.',
        });
      }
  
      /*
       * =========================================================
       * 2. LOAD TASK ACTIVE
       * =========================================================
       */
  
      const tasks =
        await this.database.db
          .select({
            id:
              campaignTasks.id,
  
            code:
              campaignTasks.code,
  
            title:
              campaignTasks.title,
  
            positionId:
              campaignTasks.positionId,
          })
          .from(
            campaignTasks,
          )
          .where(
            and(
              eq(
                campaignTasks.campaignId,
                campaignId,
              ),
  
              eq(
                campaignTasks.isActive,
                true,
              ),
            ),
          );
  
      const taskMap =
        new Map<
          string,
          (typeof tasks)[number]
        >();
  
      for (
        const task
        of tasks
      ) {
        /*
         * Task cũ chưa có code
         * không được dùng cho Excel import.
         */
        if (!task.code) {
          continue;
        }
  
        taskMap.set(
          this.normalizeCode(
            task.code,
          ),
          task,
        );
      }
  
      /*
       * =========================================================
       * 3. LOAD TNV CONFIRMED
       * =========================================================
       */
  
      const volunteers =
        await this.database.db
          .select({
            applicationId:
              campaignApplications.id,
  
            positionId:
              campaignApplications.positionId,
  
            email:
              users.email,
  
            name:
              users.name,
  
            positionName:
              campaignPositions.name,
          })
          .from(
            campaignApplications,
          )
          .innerJoin(
            users,
            eq(
              campaignApplications
                .applicantUserId,
              users.id,
            ),
          )
          .innerJoin(
            campaignPositions,
            eq(
              campaignApplications.positionId,
              campaignPositions.id,
            ),
          )
          .where(
            and(
              eq(
                campaignApplications.campaignId,
                campaignId,
              ),
  
              /*
               * WITHDRAW_REQUESTED vẫn giữ slot
               * nhưng không nhận task mới.
               */
              eq(
                campaignApplications.status,
                'CONFIRMED',
              ),
            ),
          );
  
      const volunteerMap =
        new Map<
          string,
          (typeof volunteers)[number]
        >();
  
      for (
        const volunteer
        of volunteers
      ) {
        volunteerMap.set(
          this.normalizeEmail(
            volunteer.email,
          ),
          volunteer,
        );
      }
  
      /*
       * =========================================================
       * 4. LOAD ASSIGNMENT ĐÃ CÓ
       * =========================================================
       */
  
      const existingAssignments =
        await this.database.db
          .select({
            taskId:
              taskAssignments.taskId,
  
            campaignApplicationId:
              taskAssignments
                .campaignApplicationId,
          })
          .from(
            taskAssignments,
          )
          .innerJoin(
            campaignTasks,
            eq(
              taskAssignments.taskId,
              campaignTasks.id,
            ),
          )
          .where(
            eq(
              campaignTasks.campaignId,
              campaignId,
            ),
          );
  
      const existingPairs =
        new Set<string>();
  
      for (
        const assignment
        of existingAssignments
      ) {
        existingPairs.add(
          this.makePairKey(
            assignment.taskId,
            assignment.campaignApplicationId,
          ),
        );
      }
  
      /*
       * Duplicate ngay trong file hiện tại.
       */
      const filePairs =
        new Set<string>();
  
      const results:
        AssignmentImportRowResult[] =
          [];
  
      /*
       * =========================================================
       * 5. VALIDATE TỪNG DÒNG
       * =========================================================
       */
  
      for (
        const row
        of rows
      ) {
        /*
         * TASK CODE
         */
        const taskCode =
          this.normalizeCode(
            row.taskCode,
          );
  
        if (!taskCode) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_CODE_REQUIRED',
              'Thiếu taskCode.',
            ),
          );
  
          continue;
        }
  
        if (
          !/^[A-Z0-9_-]+$/
            .test(
              taskCode,
            )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_CODE_INVALID',
              'taskCode chỉ được chứa chữ cái, số, dấu _ hoặc -.',
              taskCode,
            ),
          );
  
          continue;
        }
  
        const task =
          taskMap.get(
            taskCode,
          );
  
        if (!task) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_CODE_NOT_FOUND',
              'Không tìm thấy taskCode đang hoạt động trong chiến dịch.',
              taskCode,
            ),
          );
  
          continue;
        }
  
        /*
         * taskTitle chỉ dùng kiểm tra chéo.
         */
        if (
          row.taskTitle.trim()
          && this.normalizeText(
            row.taskTitle,
          )
            !== this.normalizeText(
              task.title,
            )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_TITLE_MISMATCH',
              'taskTitle không khớp với taskCode.',
              taskCode,
            ),
          );
  
          continue;
        }
  
        /*
         * VOLUNTEER EMAIL
         */
        const volunteerEmail =
          this.normalizeEmail(
            row.volunteerEmail,
          );
  
        if (!volunteerEmail) {
          results.push(
            this.fail(
              row.rowNumber,
              'VOLUNTEER_EMAIL_REQUIRED',
              'Thiếu volunteerEmail.',
              taskCode,
            ),
          );
  
          continue;
        }
  
        if (
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/
            .test(
              volunteerEmail,
            )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'VOLUNTEER_EMAIL_INVALID',
              'volunteerEmail không đúng định dạng.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        const volunteer =
          volunteerMap.get(
            volunteerEmail,
          );
  
        if (!volunteer) {
          results.push(
            this.fail(
              row.rowNumber,
              'VOLUNTEER_NOT_CONFIRMED',
              'Không tìm thấy TNV CONFIRMED với email này trong chiến dịch.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * Tên chỉ để kiểm tra chéo.
         */
        if (
          row.volunteerName.trim()
          && this.normalizeText(
            row.volunteerName,
          )
            !== this.normalizeText(
              volunteer.name ?? '',
            )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'VOLUNTEER_NAME_MISMATCH',
              'volunteerName không khớp với volunteerEmail.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * Position trong Excel chỉ để kiểm tra chéo.
         */
        if (
          row.positionName.trim()
          && this.normalizeText(
            row.positionName,
          )
            !== this.normalizeText(
              volunteer.positionName,
            )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'VOLUNTEER_POSITION_MISMATCH',
              'positionName không khớp vị trí của TNV.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * Task có position riêng thì TNV
         * phải thuộc đúng position.
         */
        if (
          task.positionId !== null
          && task.positionId
            !== volunteer.positionId
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_ASSIGNMENT_POSITION_MISMATCH',
              'Task không thuộc vị trí của TNV.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * =====================================================
         * SCHEDULE
         * =====================================================
         */
  
        const startResult =
          this.parseImportDate(
            row.scheduledStartAt,
          );
  
        if (
          startResult.type ===
          'INVALID'
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'INVALID_SCHEDULE_START',
              'scheduledStartAt không đúng định dạng.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        const endResult =
          this.parseImportDate(
            row.scheduledEndAt,
          );
  
        if (
          endResult.type ===
          'INVALID'
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'INVALID_SCHEDULE_END',
              'scheduledEndAt không đúng định dạng.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        const scheduledStartAt =
          startResult.date;
  
        const scheduledEndAt =
          endResult.date;
  
        /*
         * Có start thì phải có end và ngược lại.
         */
        if (
          Boolean(
            scheduledStartAt,
          )
          !== Boolean(
            scheduledEndAt,
          )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'ASSIGNMENT_SCHEDULE_INCOMPLETE',
              'Phải có đồng thời scheduledStartAt và scheduledEndAt.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * End phải sau Start.
         */
        if (
          scheduledStartAt
          && scheduledEndAt
          && scheduledEndAt.getTime()
            <= scheduledStartAt.getTime()
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'ASSIGNMENT_SCHEDULE_INVALID',
              'scheduledEndAt phải sau scheduledStartAt.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * Guard chống nhập nhầm thời lượng.
         */
        if (
          scheduledStartAt
          && scheduledEndAt
        ) {
          const durationMs =
            scheduledEndAt.getTime()
            - scheduledStartAt.getTime();
  
          const maxDurationMs =
            7
            * 24
            * 60
            * 60
            * 1000;
  
          if (
            durationMs > maxDurationMs
          ) {
            results.push(
              this.fail(
                row.rowNumber,
                'ASSIGNMENT_SCHEDULE_TOO_LONG',
                'Thời lượng assignment không được vượt quá 7 ngày.',
                taskCode,
                volunteerEmail,
              ),
            );
  
            continue;
          }
        }
  
        /*
         * Không được bắt đầu trước campaign.
         */
        if (
          scheduledStartAt
          && scheduledStartAt.getTime()
            < campaignStartAt.getTime()
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'ASSIGNMENT_BEFORE_CAMPAIGN',
              'Thời gian bắt đầu assignment nằm trước thời gian bắt đầu chiến dịch.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * Không được kết thúc sau campaign.
         */
        if (
          scheduledEndAt
          && scheduledEndAt.getTime()
            > campaignEndAt.getTime()
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'ASSIGNMENT_AFTER_CAMPAIGN',
              'Thời gian kết thúc assignment nằm sau thời gian kết thúc chiến dịch.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * TEXT
         */
        const workLocation =
          row.workLocation.trim();
  
        const assignmentNote =
          row.assignmentNote.trim();
  
        if (
          workLocation.length > 255
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'WORK_LOCATION_TOO_LONG',
              'workLocation tối đa 255 ký tự.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        if (
          assignmentNote.length > 2000
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'ASSIGNMENT_NOTE_TOO_LONG',
              'assignmentNote tối đa 2000 ký tự.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        /*
         * =====================================================
         * DUPLICATE
         * =====================================================
         */
  
        const pairKey =
          this.makePairKey(
            task.id,
            volunteer.applicationId,
          );
  
        if (
          existingPairs.has(
            pairKey,
          )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_ASSIGNMENT_ALREADY_EXISTS',
              'TNV đã được giao task này.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        if (
          filePairs.has(
            pairKey,
          )
        ) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_ASSIGNMENT_DUPLICATED_IN_FILE',
              'Task và TNV bị lặp lại trong file Excel.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        filePairs.add(
          pairKey,
        );
  
        /*
         * =====================================================
         * PREVIEW
         * =====================================================
         *
         * Không INSERT DB.
         */
        if (preview) {
          results.push({
            row:
              row.rowNumber,
  
            status:
              'READY',
  
            taskCode,
  
            volunteerEmail,
          });
  
          continue;
        }
  
        /*
         * =====================================================
         * IMPORT THẬT
         * =====================================================
         */
  
        const [created] =
          await this.database.db
            .insert(
              taskAssignments,
            )
            .values({
              taskId:
                task.id,
  
              campaignApplicationId:
                volunteer.applicationId,
  
              assignedByUserId:
                requestingUserId,
  
              status:
                'ASSIGNED',
  
              scheduledStartAt:
                scheduledStartAt
                ?? null,
  
              scheduledEndAt:
                scheduledEndAt
                ?? null,
  
              workLocation:
                workLocation
                || null,
  
              assignmentNote:
                assignmentNote
                || null,
            })
            .onConflictDoNothing()
            .returning({
              id:
                taskAssignments.id,
            });
  
        if (!created) {
          results.push(
            this.fail(
              row.rowNumber,
              'TASK_ASSIGNMENT_ALREADY_EXISTS',
              'Assignment vừa được tạo bởi thao tác khác.',
              taskCode,
              volunteerEmail,
            ),
          );
  
          continue;
        }
  
        existingPairs.add(
          pairKey,
        );
  
        results.push({
          row:
            row.rowNumber,
  
          status:
            'SUCCESS',
  
          taskCode,
  
          volunteerEmail,
  
          assignmentId:
            created.id,
        });
      }
  
      /*
       * =========================================================
       * REPORT
       * =========================================================
       */
  
      const readyCount =
        results.filter(
          (item) =>
            item.status ===
            'READY',
        ).length;
  
      const successCount =
        results.filter(
          (item) =>
            item.status ===
            'SUCCESS',
        ).length;
  
      const failedCount =
        results.filter(
          (item) =>
            item.status ===
            'FAILED',
        ).length;
  
      return {
        mode:
          preview
            ? 'PREVIEW'
            : 'IMPORT',
  
        totalRows:
          results.length,
  
        readyCount,
  
        successCount,
  
        failedCount,
  
        results,
      };
    }
  
    /*
     * =========================================================
     * EXCEL HELPERS
     * =========================================================
     */
  
    private cellToText(
      cell: ExcelJS.Cell,
    ): string {
      return cell.text
        .trim();
    }
  
    private dateCellToText(
      cell: ExcelJS.Cell,
    ): string {
      const value =
        cell.value;
  
      if (
        value instanceof Date
      ) {
        return this.formatExcelDate(
          value,
        );
      }
  
      return cell.text
        .trim();
    }
  
    /*
     * Excel Date → YYYY-MM-DD HH:mm
     */
    private formatExcelDate(
      value: Date,
    ): string {
      const year =
        value.getUTCFullYear();
  
      const month =
        String(
          value.getUTCMonth()
          + 1,
        ).padStart(
          2,
          '0',
        );
  
      const day =
        String(
          value.getUTCDate(),
        ).padStart(
          2,
          '0',
        );
  
      const hour =
        String(
          value.getUTCHours(),
        ).padStart(
          2,
          '0',
        );
  
      const minute =
        String(
          value.getUTCMinutes(),
        ).padStart(
          2,
          '0',
        );
  
      return (
        `${year}-${month}-${day}`
        + ` ${hour}:${minute}`
      );
    }
  
    /*
     * PHAN_CONG không cho phép formula.
     */
    private isFormulaCell(
      cell: ExcelJS.Cell,
    ): boolean {
      const value =
        cell.value;
  
      return (
        typeof value === 'object'
        && value !== null
        && 'formula' in value
      );
    }
  
    /*
     * =========================================================
     * PARSE WORKBOOK
     * =========================================================
     */
  
    private async parseWorkbook(
      buffer: Buffer,
    ): Promise<
      ParsedAssignmentImportRow[]
    > {
      const workbook =
        new ExcelJS.Workbook();
  
      /*
       * Fastify trả Node Buffer.
       * Copy sang ArrayBuffer thật để ExcelJS load.
       */
      try {
        const excelArrayBuffer =
          new ArrayBuffer(
            buffer.byteLength,
          );
  
        const excelBytes =
          new Uint8Array(
            excelArrayBuffer,
          );
  
        excelBytes.set(
          buffer,
        );
  
        await workbook.xlsx.load(
          excelArrayBuffer,
        );
      } catch {
        throw new BadRequestException({
          code:
            'INVALID_EXCEL_FILE',
  
          message:
            'File Excel không hợp lệ hoặc bị hỏng.',
        });
      }
  
      const worksheet =
        workbook.getWorksheet(
          'PHAN_CONG',
        );
  
      if (!worksheet) {
        throw new BadRequestException({
          code:
            'PHAN_CONG_SHEET_NOT_FOUND',
  
          message:
            'File Excel phải có sheet PHAN_CONG.',
        });
      }
  
      /*
       * 1 header + tối đa 500 dòng dữ liệu.
       */
      if (
        worksheet.rowCount > 501
      ) {
        throw new BadRequestException({
          code:
            'EXCEL_TOO_MANY_ROWS',
  
          message:
            'Sheet PHAN_CONG chỉ được tối đa 500 dòng dữ liệu.',
        });
      }
  
      if (
        worksheet.columnCount > 20
      ) {
        throw new BadRequestException({
          code:
            'EXCEL_TOO_MANY_COLUMNS',
  
          message:
            'Sheet PHAN_CONG có quá nhiều cột.',
        });
      }
  
      const headerRow =
        worksheet.getRow(1);
  
      const headerMap =
        new Map<
          string,
          number
        >();
  
      const allowedHeaders =
        new Set([
          'stt',
          'taskcode',
          'tasktitle',
          'volunteeremail',
          'volunteername',
          'positionname',
          'scheduledstartat',
          'scheduledendat',
          'worklocation',
          'assignmentnote',
        ]);
  
      headerRow.eachCell(
        (
          cell,
          columnNumber,
        ) => {
          const key =
            this.normalizeHeader(
              cell.text,
            );
  
          if (!key) {
            return;
          }
  
          if (
            !allowedHeaders.has(
              key,
            )
          ) {
            throw new BadRequestException({
              code:
                'UNKNOWN_EXCEL_HEADER',
  
              message:
                `Không hỗ trợ cột "${cell.text}" trong sheet PHAN_CONG.`,
            });
          }
  
          if (
            headerMap.has(
              key,
            )
          ) {
            throw new BadRequestException({
              code:
                'DUPLICATE_EXCEL_HEADER',
  
              message:
                `Header "${cell.text}" bị lặp trong sheet PHAN_CONG.`,
            });
          }
  
          headerMap.set(
            key,
            columnNumber,
          );
        },
      );
  
      /*
       * Chỉ 2 header bắt buộc.
       */
      const taskCodeColumn =
        headerMap.get(
          'taskcode',
        );
  
      const volunteerEmailColumn =
        headerMap.get(
          'volunteeremail',
        );
  
      if (
        !taskCodeColumn
        || !volunteerEmailColumn
      ) {
        throw new BadRequestException({
          code:
            'INVALID_EXCEL_HEADERS',
  
          message:
            'Sheet PHAN_CONG bắt buộc phải có cột taskCode và volunteerEmail.',
        });
      }
  
      const rows:
        ParsedAssignmentImportRow[] =
          [];
  
      for (
        let rowNumber = 2;
        rowNumber
          <= worksheet.rowCount;
        rowNumber += 1
      ) {
        const row =
          worksheet.getRow(
            rowNumber,
          );
  
        const getText = (
          header: string,
        ): string => {
          const columnNumber =
            headerMap.get(
              header,
            );
  
          if (!columnNumber) {
            return '';
          }
  
          const cell =
            row.getCell(
              columnNumber,
            );
  
          if (
            this.isFormulaCell(
              cell,
            )
          ) {
            throw new BadRequestException({
              code:
                'EXCEL_FORMULA_NOT_ALLOWED',
  
              message:
                `Không cho phép formula tại dòng ${rowNumber}, cột ${header}.`,
            });
          }
  
          return this.cellToText(
            cell,
          );
        };
  
        const getDateText = (
          header: string,
        ): string => {
          const columnNumber =
            headerMap.get(
              header,
            );
  
          if (!columnNumber) {
            return '';
          }
  
          const cell =
            row.getCell(
              columnNumber,
            );
  
          if (
            this.isFormulaCell(
              cell,
            )
          ) {
            throw new BadRequestException({
              code:
                'EXCEL_FORMULA_NOT_ALLOWED',
  
              message:
                `Không cho phép formula tại dòng ${rowNumber}, cột ${header}.`,
            });
          }
  
          return this.dateCellToText(
            cell,
          );
        };
  
        const parsedRow:
          ParsedAssignmentImportRow = {
            rowNumber,
  
            taskCode:
              getText(
                'taskcode',
              ),
  
            taskTitle:
              getText(
                'tasktitle',
              ),
  
            volunteerEmail:
              getText(
                'volunteeremail',
              ),
  
            volunteerName:
              getText(
                'volunteername',
              ),
  
            positionName:
              getText(
                'positionname',
              ),
  
            scheduledStartAt:
              getDateText(
                'scheduledstartat',
              ),
  
            scheduledEndAt:
              getDateText(
                'scheduledendat',
              ),
  
            workLocation:
              getText(
                'worklocation',
              ),
  
            assignmentNote:
              getText(
                'assignmentnote',
              ),
          };
  
        /*
         * STT không tham gia import.
         * Dòng nghiệp vụ trống thì bỏ qua.
         */
        const isEmpty =
          !parsedRow.taskCode
          && !parsedRow.taskTitle
          && !parsedRow.volunteerEmail
          && !parsedRow.volunteerName
          && !parsedRow.positionName
          && !parsedRow.scheduledStartAt
          && !parsedRow.scheduledEndAt
          && !parsedRow.workLocation
          && !parsedRow.assignmentNote;
  
        if (isEmpty) {
          continue;
        }
  
        rows.push(
          parsedRow,
        );
      }
  
      return rows;
    }
  
    /*
     * =========================================================
     * NORMALIZATION
     * =========================================================
     */
  
    private normalizeHeader(
      value: string,
    ): string {
      return value
        .trim()
        .replace(
          /[\s_*()-]+/g,
          '',
        )
        .toLowerCase();
    }
  
    private normalizeCode(
      value: string,
    ): string {
      return value
        .trim()
        .toUpperCase();
    }
  
    private normalizeEmail(
      value: string,
    ): string {
      return value
        .trim()
        .toLowerCase();
    }
  
    private normalizeText(
      value: string,
    ): string {
      return value
        .trim()
        .replace(
          /\s+/g,
          ' ',
        )
        .toLocaleLowerCase(
          'vi-VN',
        );
    }
  
    private makePairKey(
      taskId: string,
      applicationId: string,
    ): string {
      return `${taskId}:${applicationId}`;
    }
  
    /*
     * =========================================================
     * DATETIME
     * =========================================================
     */
  
    private parseImportDate(
      value: string,
    ):
      | {
          type: 'EMPTY';
          date: undefined;
        }
      | {
          type: 'VALID';
          date: Date;
        }
      | {
          type: 'INVALID';
          date: undefined;
        } {
      const text =
        value.trim();
  
      if (!text) {
        return {
          type:
            'EMPTY',
  
          date:
            undefined,
        };
      }
  
      /*
       * Chỉ nhận:
       * YYYY-MM-DD HH:mm
       */
      const match =
        /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/
          .exec(
            text,
          );
  
      if (!match) {
        return {
          type:
            'INVALID',
  
          date:
            undefined,
        };
      }
  
      const year =
        Number(
          match[1],
        );
  
      const month =
        Number(
          match[2],
        );
  
      const day =
        Number(
          match[3],
        );
  
      const hour =
        Number(
          match[4],
        );
  
      const minute =
        Number(
          match[5],
        );
  
      if (
        month < 1
        || month > 12
        || day < 1
        || day > 31
        || hour < 0
        || hour > 23
        || minute < 0
        || minute > 59
      ) {
        return {
          type:
            'INVALID',
  
          date:
            undefined,
        };
      }
  
      /*
       * Check ngày có tồn tại thật.
       *
       * Ví dụ:
       * 2026-02-31 → INVALID
       */
      const calendarCheck =
        new Date(
          Date.UTC(
            year,
            month - 1,
            day,
            12,
            0,
            0,
          ),
        );
  
      if (
        calendarCheck
          .getUTCFullYear()
          !== year
        || calendarCheck
          .getUTCMonth()
          + 1
          !== month
        || calendarCheck
          .getUTCDate()
          !== day
      ) {
        return {
          type:
            'INVALID',
  
          date:
            undefined,
        };
      }
  
      /*
       * NOI hiện dùng giờ Việt Nam GMT+7.
       */
      const date =
        new Date(
          `${text.replace(
            ' ',
            'T',
          )}:00+07:00`,
        );
  
      if (
        Number.isNaN(
          date.getTime(),
        )
      ) {
        return {
          type:
            'INVALID',
  
          date:
            undefined,
        };
      }
  
      return {
        type:
          'VALID',
  
        date,
      };
    }
  
    /*
     * =========================================================
     * RESULT HELPERS
     * =========================================================
     */
  
    private fail(
      row: number,
      code: string,
      message: string,
      taskCode?: string,
      volunteerEmail?: string,
    ): AssignmentImportRowResult {
      return {
        row,
  
        status:
          'FAILED',
  
        taskCode,
  
        volunteerEmail,
  
        code,
  
        message,
      };
    }
  
    /*
     * =========================================================
     * CAMPAIGN
     * =========================================================
     */
  
    private async getCampaign(
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id:
              campaigns.id,
  
            organizationId:
              campaigns.organizationId,
  
            status:
              campaigns.status,
  
            startAt:
              campaigns.startAt,
  
            endAt:
              campaigns.endAt,
          })
          .from(
            campaigns,
          )
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
  
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
  
      return campaign;
    }
  }