import {
    Transform,
  } from 'class-transformer';
  
  import {
    IsDateString,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
  } from 'class-validator';
  
  export class CreateTaskAssignmentDto {
    /*
     * Application của TNV trong campaign.
     * Backend sẽ kiểm tra TNV có CONFIRMED hay không.
     */
    @IsUUID()
    campaignApplicationId!: string;
  
    /*
     * Thời gian bắt đầu ca/công việc riêng của TNV.
     *
     * Ví dụ ISO:
     * 2026-10-30T06:00:00+07:00
     */
    @IsOptional()
    @IsDateString()
    scheduledStartAt?: string;
  
    /*
     * Nếu có start thì phải có end.
     * Rule này sẽ được kiểm tiếp trong Service.
     */
    @IsOptional()
    @IsDateString()
    scheduledEndAt?: string;
  
    /*
     * Khu vực làm việc cụ thể.
     *
     * Ví dụ:
     * "Cổng A"
     * "Khu sân khấu"
     * "Quầy tiếp nhận số 2"
     */
    @IsOptional()
    @Transform(({ value }) =>
      typeof value === 'string'
        ? value.trim()
        : value,
    )
    @IsString()
    @MaxLength(255)
    workLocation?: string;
  
    /*
     * Ghi chú riêng của BTC dành cho TNV.
     */
    @IsOptional()
    @Transform(({ value }) =>
      typeof value === 'string'
        ? value.trim()
        : value,
    )
    @IsString()
    @MaxLength(2000)
    assignmentNote?: string;
  }