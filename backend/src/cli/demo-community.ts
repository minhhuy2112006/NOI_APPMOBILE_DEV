/**
 * Người, tổ chức và chiến dịch hư cấu để bản trình diễn trông như đang có người dùng.
 * Mọi tên, số điện thoại, số tiền ở đây đều không có thật.
 */
export type DemoPerson = {
  key: string;
  name: string;
  city: string;
  gender: 'Nữ' | 'Nam';
  birthday: string;
  skills: string[];
  bio: string;
  /** Số thứ tự ảnh đại diện; bỏ trống thì ứng dụng hiện chữ cái đầu của tên. */
  avatar?: number;
  joinedDaysAgo: number;
};

const person = (
  key: string,
  name: string,
  city: string,
  gender: 'Nữ' | 'Nam',
  birthday: string,
  skills: string[],
  joinedDaysAgo: number,
  avatar: number | undefined,
  bio: string,
): DemoPerson => ({
  key,
  name,
  city,
  gender,
  birthday,
  skills,
  bio,
  avatar,
  joinedDaysAgo,
});

export const demoPeople: DemoPerson[] = [
  person(
    'thuha',
    'Trần Thu Hà',
    'Hà Nội',
    'Nữ',
    '1998-04-12',
    ['Giao tiếp', 'Đọc sách'],
    320,
    4,
    'Giáo viên tiểu học, thích kể chuyện cho các em nhỏ.',
  ),
  person(
    'ducanh',
    'Lê Đức Anh',
    'Hà Nội',
    'Nam',
    '1995-09-03',
    ['Sơ cứu', 'Hậu cần'],
    310,
    1,
    'Đi nhiều, làm được việc nặng.',
  ),
  person(
    'baochau',
    'Nguyễn Bảo Châu',
    'TP. Hồ Chí Minh',
    'Nữ',
    '2003-01-25',
    ['Chụp ảnh', 'Giao tiếp'],
    295,
    7,
    'Sinh viên báo chí, mang máy ảnh đi khắp nơi.',
  ),
  person(
    'giahuy',
    'Phạm Gia Huy',
    'TP. Hồ Chí Minh',
    'Nam',
    '2001-07-19',
    ['Làm việc nhóm', 'Hậu cần'],
    280,
    3,
    'Cuối tuần rảnh là đi.',
  ),
  person(
    'khanhlinh',
    'Đỗ Khánh Linh',
    'Đà Nẵng',
    'Nữ',
    '1999-11-08',
    ['Nấu ăn', 'Giao tiếp'],
    270,
    9,
    'Mê biển và mê nấu ăn cho đông người.',
  ),
  person(
    'tuankiet',
    'Võ Tuấn Kiệt',
    'Đà Nẵng',
    'Nam',
    '1997-02-14',
    ['Sơ cứu', 'Làm việc nhóm'],
    262,
    14,
    'Cứu hộ bãi biển bán thời gian.',
  ),
  person(
    'ngocmai',
    'Huỳnh Ngọc Mai',
    'Cần Thơ',
    'Nữ',
    '2002-05-30',
    ['Đọc sách', 'Làm việc nhóm'],
    250,
    19,
    'Thích dạy các em học chữ.',
  ),
  person(
    'hoangnam',
    'Bùi Hoàng Nam',
    'Cần Thơ',
    'Nam',
    '1993-12-01',
    ['Hậu cần', 'Nấu ăn'],
    244,
    17,
    'Có xe tải nhỏ, chở đồ giúp được.',
  ),
  person(
    'phuongthao',
    'Đặng Phương Thảo',
    'Huế',
    'Nữ',
    '2000-08-21',
    ['Giao tiếp', 'Nấu ăn'],
    230,
    24,
    'Nấu chay ngon, nói chuyện với ông bà cũng giỏi.',
  ),
  person(
    'quocbao',
    'Hồ Quốc Bảo',
    'Quảng Trị',
    'Nam',
    '1996-03-17',
    ['Hậu cần', 'Sơ cứu'],
    221,
    21,
    'Quen vùng lũ, biết chèo thuyền.',
  ),
  person(
    'minhthu',
    'Ngô Minh Thư',
    'Hà Nội',
    'Nữ',
    '2004-10-10',
    ['Đọc sách', 'Chụp ảnh'],
    210,
    23,
    'Tân sinh viên, lần đầu đi tình nguyện từ năm lớp 11.',
  ),
  person(
    'thanhdat',
    'Dương Thành Đạt',
    'Hải Phòng',
    'Nam',
    '1994-06-06',
    ['Làm việc nhóm'],
    198,
    5,
    'Kỹ sư điện, sửa được đồ dùng lặt vặt.',
  ),
  person(
    'hongnhung',
    'Lý Hồng Nhung',
    'TP. Hồ Chí Minh',
    'Nữ',
    '1990-01-09',
    ['Nấu ăn', 'Giao tiếp'],
    185,
    26,
    'Mẹ của hai bạn nhỏ, hay đi cùng con.',
  ),
  person(
    'anhtuan',
    'Phan Anh Tuấn',
    'Gia Lai',
    'Nam',
    '1988-09-27',
    ['Sơ cứu', 'Giao tiếp'],
    176,
    28,
    'Điều dưỡng, tham gia các chuyến khám lưu động.',
  ),
  person(
    'camtu',
    'Trịnh Cẩm Tú',
    'Lào Cai',
    'Nữ',
    '1997-07-07',
    ['Hậu cần', 'Giao tiếp'],
    160,
    30,
    'Sống ở vùng cao, biết đường vào bản.',
  ),
  person(
    'vanlong',
    'Cao Văn Long',
    'Lào Cai',
    'Nam',
    '1992-04-04',
    ['Hậu cần'],
    151,
    undefined,
    'Lái xe đường núi.',
  ),
  person(
    'yennhi',
    'Mai Yến Nhi',
    'Đắk Lắk',
    'Nữ',
    '2001-12-24',
    ['Chụp ảnh', 'Làm việc nhóm'],
    140,
    27,
    'Quay phim, dựng clip cho chuyến đi.',
  ),
  person(
    'trongnghia',
    'Tạ Trọng Nghĩa',
    'Đắk Lắk',
    'Nam',
    '1989-05-15',
    ['Làm việc nhóm', 'Hậu cần'],
    128,
    29,
    'Thợ lắp máy lọc nước.',
  ),
  person(
    'diemmy',
    'Lâm Diễm My',
    'TP. Hồ Chí Minh',
    'Nữ',
    '2000-02-02',
    ['Giao tiếp', 'Đọc sách'],
    111,
    11,
    'Dạy kèm tiếng Anh trực tuyến.',
  ),
  person(
    'huuphuoc',
    'Đinh Hữu Phước',
    'Đồng Nai',
    'Nam',
    '1998-08-18',
    ['Làm việc nhóm'],
    95,
    18,
    'Lập trình viên, mê sửa máy tính cũ.',
  ),
  person(
    'thuytien',
    'Vũ Thủy Tiên',
    'Hà Nội',
    'Nữ',
    '1996-11-11',
    ['Giao tiếp', 'Sơ cứu'],
    80,
    10,
    'Hiến máu lần thứ chín.',
  ),
  person(
    'kienvan',
    'Lương Kiến Văn',
    'Hà Nội',
    'Nam',
    '1999-03-29',
    ['Chụp ảnh'],
    64,
    25,
    'Chụp ảnh sự kiện cộng đồng.',
  ),
  person(
    'anngoc',
    'Tống An Ngọc',
    'TP. Hồ Chí Minh',
    'Nữ',
    '2005-06-20',
    ['Đọc sách'],
    41,
    undefined,
    'Mới tham gia, mong được làm quen với mọi người.',
  ),
  person(
    'sonhai',
    'Quách Sơn Hải',
    'Khánh Hòa',
    'Nam',
    '1991-10-05',
    ['Nấu ăn', 'Hậu cần'],
    26,
    16,
    'Đầu bếp, đứng bếp cho 300 suất ăn được.',
  ),
];

export type DemoOrganization = {
  key: string;
  name: string;
  logo?: string;
  description: string;
  /** Người đại diện; `organizer` là tài khoản tochuc@noi.test. */
  owner: string;
  members: string[];
  verified: boolean;
};

export const demoOrganizations: DemoOrganization[] = [
  {
    key: 'mam-xanh',
    name: 'Nhóm Mầm Xanh',
    logo: 'logo-mam-xanh',
    owner: 'organizer',
    members: ['giahuy', 'khanhlinh'],
    verified: true,
    description:
      'Trồng cây, dọn rác và chia sẻ thói quen sống xanh tại công viên, bãi biển và trường học.',
  },
  {
    key: 'sach-cho-em',
    name: 'Nhóm Sách Cho Em',
    logo: 'logo-sach-cho-em',
    owner: 'organizer',
    members: ['thuha', 'minhthu'],
    verified: true,
    description:
      'Gom sách cũ, dựng góc đọc và cùng các em nhỏ đọc sách mỗi cuối tuần.',
  },
  {
    key: 'bep-chia-se',
    name: 'Bếp Chia Sẻ',
    logo: 'logo-bep-chia-se',
    owner: 'organizer',
    members: ['hongnhung', 'sonhai'],
    verified: true,
    description:
      'Bếp cộng đồng nấu và trao suất ăn cho người lao động khó khăn, bệnh nhân nghèo.',
  },
  {
    key: 'quy-noi',
    name: 'Quỹ Vì cộng đồng NOI',
    logo: 'logo-quy-noi',
    owner: 'organizer',
    members: ['thuytien'],
    verified: true,
    description:
      'Tiếp nhận và công khai các khoản đóng góp cho chiến dịch cộng đồng trên NOI.',
  },
  {
    key: 'giot-hong',
    name: 'CLB Giọt Hồng',
    logo: 'logo-giot-hong',
    owner: 'thuytien',
    members: ['ducanh', 'kienvan'],
    verified: true,
    description:
      'Vận động hiến máu tình nguyện và chăm sóc người hiến máu trước, trong và sau ngày hội.',
  },
  {
    key: 'ao-am',
    name: 'Áo Ấm Vùng Cao',
    logo: 'logo-ao-am',
    owner: 'camtu',
    members: ['vanlong', 'thanhdat'],
    verified: true,
    description:
      'Kết nối áo ấm, chăn và nhu yếu phẩm từ thành phố đến các điểm trường vùng cao.',
  },
  {
    key: 'mai-am',
    name: 'Mái Ấm Nắng Chiều',
    logo: 'logo-mai-am',
    owner: 'phuongthao',
    members: ['quocbao'],
    verified: true,
    description:
      'Đồng hành cùng người cao tuổi neo đơn và trẻ em ở các mái ấm miền Trung.',
  },
  {
    key: 'nhip-song-khoe',
    name: 'Nhịp Sống Khỏe',
    logo: 'logo-nhip-song-khoe',
    owner: 'anhtuan',
    members: ['tuankiet', 'trongnghia'],
    verified: true,
    description: 'Khám bệnh lưu động, dạy sơ cứu và đưa nước sạch về làng.',
  },
  {
    key: 'lop-hoc-dem',
    name: 'Lớp Học Đêm',
    logo: 'logo-lop-hoc-dem',
    owner: 'ngocmai',
    members: ['diemmy', 'huuphuoc'],
    verified: true,
    description:
      'Lớp học miễn phí buổi tối và gia sư trực tuyến cho các em phải nghỉ học sớm.',
  },
  {
    key: 'tu-sach-xom-nho',
    name: 'Tủ Sách Xóm Nhỏ',
    owner: 'hoangnam',
    members: [],
    verified: false,
    description: 'Tủ sách tự quản ở các xóm trọ, mượn trả không cần đặt cọc.',
  },
];

type Position = [name: string, description: string];
export type DemoActivity = {
  org: string;
  title: string;
  category: string;
  city: string;
  place: string;
  cover: string;
  gallery?: string[];
  status:
    | 'COMPLETED'
    | 'ONGOING'
    | 'PUBLISHED'
    | 'DRAFT'
    | 'PENDING_REVIEW'
    | 'CANCELLED';
  /** Ngày bắt đầu và kết thúc, tính từ hôm nay. */
  day: number;
  lastDay?: number;
  start: string;
  end: string;
  capacity: number;
  featured?: boolean;
  online?: boolean;
  waitlistOnly?: boolean;
  summary: string;
  description: string;
  preparation: string;
  audience: string;
  skills: string[];
  benefits: string[];
  positions: Position[];
  tasks: string[];
  /** Số người đã nhận chỗ, đang chờ duyệt và trong danh sách chờ. */
  people: { joined: number; pending?: number; waitlisted?: number };
  posts?: { day: number; title: string; body: string; images: string[] }[];
  reviewNote?: string;
};

export const demoActivities: DemoActivity[] = [
  {
    org: 'mai-am',
    title: 'Đêm hội trăng rằm cho em',
    category: 'Cộng đồng',
    city: 'Huế',
    place: 'Sân sinh hoạt phường Thuận Hóa',
    cover: 'cover-trung-thu',
    gallery: ['photo-san-choi', 'scene-qua'],
    status: 'COMPLETED',
    day: -88,
    start: '16:00',
    end: '20:30',
    capacity: 24,
    summary:
      'Rước đèn, phá cỗ và tặng quà trung thu cho 150 em nhỏ ở các mái ấm.',
    description:
      'Chúng mình dựng sân khấu nhỏ, làm đèn lồng cùng các em, tổ chức trò chơi dân gian rồi cùng phá cỗ đêm rằm. Mỗi nhóm tình nguyện đồng hành với một tổ mười em trong suốt buổi tối.',
    preparation:
      'Mặc áo sáng màu, đi giày dễ vận động. Có thể mang theo một món đồ chơi còn tốt để tặng.',
    audience: 'Người yêu trẻ nhỏ, từ 16 tuổi.',
    skills: ['Giao tiếp', 'Làm việc nhóm'],
    benefits: ['Ăn nhẹ buổi tối', 'Giấy chứng nhận'],
    positions: [
      [
        'Đồng hành cùng các em',
        'Chơi và trông một tổ mười em trong suốt chương trình.',
      ],
      [
        'Hậu cần sân khấu',
        'Dựng sân khấu, âm thanh, đèn và dọn dẹp sau buổi diễn.',
      ],
    ],
    tasks: [
      'Làm 60 chiếc đèn lồng',
      'Chia phần quà theo danh sách',
      'Dọn sân sau chương trình',
    ],
    people: { joined: 11 },
    posts: [
      {
        day: -87,
        title: 'Một đêm rằm thật vui',
        body: '152 em nhỏ đã cùng rước đèn và phá cỗ. Cảm ơn 11 bạn tình nguyện viên đã ở lại đến tận khi chiếc ghế cuối cùng được xếp gọn.',
        images: ['photo-san-choi'],
      },
    ],
  },
  {
    org: 'mam-xanh',
    title: 'Đổi rác lấy cây',
    category: 'Môi trường',
    city: 'TP. Hồ Chí Minh',
    place: 'Nhà văn hóa phường Bình Thạnh',
    cover: 'cover-tai-che',
    gallery: ['photo-uom-cay', 'photo-dat-trong'],
    status: 'COMPLETED',
    day: -61,
    start: '07:30',
    end: '11:30',
    capacity: 30,
    summary: 'Mang giấy, nhựa, pin cũ đến đổi lấy cây xanh nhỏ mang về nhà.',
    description:
      'Người dân mang rác tái chế đã phân loại đến cân và đổi cây. Tình nguyện viên hướng dẫn phân loại, ghi sổ và trao cây kèm hướng dẫn chăm sóc.',
    preparation: 'Mang găng tay nếu có, nón và bình nước cá nhân.',
    audience: 'Mọi người, có thể đi cùng gia đình.',
    skills: ['Giao tiếp', 'Hậu cần'],
    benefits: ['Một chậu cây nhỏ', 'Nước uống'],
    positions: [
      ['Phân loại rác', 'Kiểm tra và xếp rác vào đúng thùng.'],
      ['Trao cây', 'Ghi sổ, trao cây và hướng dẫn chăm sóc.'],
    ],
    tasks: [
      'Chuẩn bị 300 chậu cây',
      'Cân và ghi sổ rác tái chế',
      'Chuyển pin cũ đến điểm thu gom',
    ],
    people: { joined: 12 },
    posts: [
      {
        day: -60,
        title: 'Thu về 412 kg rác tái chế',
        body: 'Sau bốn giờ, ngày hội nhận 268 kg giấy, 121 kg nhựa và 23 kg pin cũ. 287 chậu cây đã theo mọi người về nhà.',
        images: ['photo-uom-cay', 'photo-dat-trong'],
      },
    ],
  },
  {
    org: 'sach-cho-em',
    title: 'Sơn lại trường em',
    category: 'Giáo dục',
    city: 'Quảng Trị',
    place: 'Điểm trường tiểu học ven sông',
    cover: 'cover-son-truong',
    gallery: ['photo-san-choi', 'photo-ke-sach'],
    status: 'COMPLETED',
    day: -45,
    lastDay: -45,
    start: '07:00',
    end: '16:30',
    capacity: 20,
    summary: 'Sơn sáu phòng học, vẽ tranh tường và dựng một góc đọc sách mới.',
    description:
      'Sau mùa mưa, tường lớp học bong tróc nhiều. Đoàn chia ba nhóm: cạo và sơn tường, vẽ tranh hành lang, lắp kệ và xếp 400 cuốn sách cho góc đọc.',
    preparation:
      'Mặc quần áo cũ, mang khẩu trang và đồ thay. Đoàn lo dụng cụ sơn.',
    audience: 'Người khỏe mạnh, làm được việc ngoài trời cả ngày.',
    skills: ['Làm việc nhóm', 'Hậu cần'],
    benefits: ['Bữa trưa', 'Xe đưa đón từ trung tâm', 'Giấy chứng nhận'],
    positions: [
      ['Sơn và vẽ tường', 'Cạo lớp cũ, sơn lót và vẽ tranh theo mẫu.'],
      ['Dựng góc đọc', 'Lắp kệ, phân loại và dán nhãn sách.'],
    ],
    tasks: [
      'Sơn sáu phòng học',
      'Vẽ tranh hành lang',
      'Xếp 400 cuốn sách lên kệ',
    ],
    people: { joined: 10 },
    posts: [
      {
        day: -44,
        title: 'Sáu phòng học đã có màu mới',
        body: 'Các em chọn màu vàng cho lớp Một và xanh biển cho lớp Năm. Góc đọc sách mở cửa vào giờ ra chơi mỗi ngày.',
        images: ['photo-ke-sach', 'photo-san-choi'],
      },
    ],
  },
  {
    org: 'mai-am',
    title: 'Chiều vui cùng ông bà',
    category: 'Cộng đồng',
    city: 'Hà Nội',
    place: 'Mái ấm người cao tuổi quận Long Biên',
    cover: 'cover-nguoi-gia',
    gallery: ['scene-trao-tay'],
    status: 'COMPLETED',
    day: -30,
    start: '14:00',
    end: '17:30',
    capacity: 16,
    summary: 'Pha trà, hát nhạc xưa và cắt tóc cho 40 ông bà ở mái ấm.',
    description:
      'Một buổi chiều chậm rãi: nghe ông bà kể chuyện, hát những bài quen, cắt tóc, sửa vài món đồ hỏng và cùng ăn bữa xế.',
    preparation:
      'Mang theo một câu chuyện hoặc một bài hát. Giữ giọng nói vừa phải, rõ ràng.',
    audience: 'Người kiên nhẫn, thích trò chuyện.',
    skills: ['Giao tiếp', 'Nấu ăn'],
    benefits: ['Bữa xế cùng ông bà'],
    positions: [
      ['Trò chuyện và văn nghệ', 'Ngồi cùng ông bà, hát và chơi cờ.'],
      ['Bếp và hậu cần', 'Nấu chè, pha trà và dọn dẹp.'],
    ],
    tasks: [
      'Nấu chè cho 60 người',
      'Sửa quạt và đèn phòng sinh hoạt',
      'Ghi lại câu chuyện của ông bà',
    ],
    people: { joined: 9 },
    posts: [
      {
        day: -29,
        title: 'Những câu chuyện được giữ lại',
        body: 'Nhóm đã ghi lại 14 câu chuyện và sẽ đóng thành một cuốn sổ nhỏ tặng mái ấm. Ông bà hẹn đoàn quay lại dịp Tết.',
        images: ['scene-hop-nhom'],
      },
    ],
  },
  {
    org: 'nhip-song-khoe',
    title: 'Nước sạch về làng',
    category: 'Cộng đồng',
    city: 'Đắk Lắk',
    place: 'Nhà cộng đồng buôn vùng ven',
    cover: 'cover-nuoc-sach',
    gallery: ['photo-mua-vang'],
    status: 'COMPLETED',
    day: -19,
    start: '07:00',
    end: '15:00',
    capacity: 18,
    summary: 'Lắp bốn cụm lọc nước và hướng dẫn bà con vệ sinh lõi lọc.',
    description:
      'Đoàn khảo sát giếng, lắp cụm lọc nước tại nhà cộng đồng và ba điểm trường, đo chất lượng nước trước và sau khi lọc, rồi hướng dẫn tổ quản lý cách thay lõi.',
    preparation: 'Mang ủng, áo mưa mỏng và đèn pin.',
    audience: 'Người có kinh nghiệm điện nước hoặc sẵn sàng học.',
    skills: ['Hậu cần', 'Làm việc nhóm'],
    benefits: ['Bữa trưa', 'Xe đưa đón', 'Giấy chứng nhận'],
    positions: [
      ['Lắp đặt', 'Nối ống, lắp lõi và chạy thử hệ thống.'],
      ['Hướng dẫn bà con', 'Giải thích cách dùng và phát tờ hướng dẫn.'],
    ],
    tasks: [
      'Đo chất lượng nước đầu vào',
      'Lắp cụm lọc tại nhà cộng đồng',
      'Hướng dẫn tổ quản lý thay lõi',
    ],
    people: { joined: 10 },
    posts: [
      {
        day: -18,
        title: 'Bốn cụm lọc đã chạy ổn định',
        body: 'Kết quả đo tại chỗ đạt yêu cầu sinh hoạt. Tổ quản lý gồm năm bà con sẽ ghi sổ và báo lại hằng tháng.',
        images: ['scene-kiem-ke'],
      },
    ],
  },
  {
    org: 'nhip-song-khoe',
    title: 'Biết sơ cứu, cứu một người',
    category: 'Y tế',
    city: 'Đà Nẵng',
    place: 'Trung tâm sinh hoạt thanh niên',
    cover: 'cover-so-cuu',
    status: 'COMPLETED',
    day: -12,
    start: '08:00',
    end: '11:30',
    capacity: 40,
    summary: 'Lớp thực hành ép tim, xử lý đuối nước và băng bó cho 120 người.',
    description:
      'Lớp chia trạm thực hành với mô hình. Tình nguyện viên hỗ trợ điều phối trạm, chuẩn bị dụng cụ và ghi nhận người hoàn thành bài thực hành.',
    preparation: 'Đến sớm 30 phút để tập trước với giảng viên.',
    audience: 'Người đã học sơ cứu được ưu tiên.',
    skills: ['Sơ cứu', 'Giao tiếp'],
    benefits: ['Tài liệu sơ cứu', 'Giấy chứng nhận'],
    positions: [
      ['Trợ giảng trạm thực hành', 'Hướng dẫn thao tác trên mô hình.'],
      ['Đón tiếp', 'Ghi danh, chia nhóm và phát tài liệu.'],
    ],
    tasks: [
      'Chuẩn bị sáu trạm thực hành',
      'Ghi danh người tham dự',
      'Tổng hợp phiếu góp ý',
    ],
    people: { joined: 12 },
    posts: [
      {
        day: -11,
        title: '118 người hoàn thành bài thực hành',
        body: 'Tài liệu của buổi học được gửi lại cho mọi người trong tuần này. Lớp tiếp theo dự kiến vào đầu năm sau.',
        images: ['scene-hop-nhom'],
      },
    ],
  },
  {
    org: 'bep-chia-se',
    title: 'Bữa sáng yêu thương',
    category: 'Cộng đồng',
    city: 'TP. Hồ Chí Minh',
    place: 'Bếp Chia Sẻ, quận 5',
    cover: 'cover-bua-sang',
    gallery: ['scene-bep', 'scene-trao-tay'],
    status: 'ONGOING',
    day: -2,
    lastDay: 6,
    start: '05:00',
    end: '21:00',
    capacity: 26,
    featured: true,
    summary:
      'Nấu và trao 200 phần ăn sáng mỗi ngày cho người lao động nghèo và bệnh nhân.',
    description:
      'Bếp đỏ lửa từ 5 giờ sáng. Cả nhóm cùng sơ chế, nấu, đóng hộp rồi đi trao ở cổng bệnh viện và bến xe.',
    preparation: 'Buộc tóc gọn, đi giày kín mũi, rửa tay trước khi vào bếp.',
    audience: 'Người dậy sớm được và tuân thủ quy định vệ sinh.',
    skills: ['Nấu ăn', 'Hậu cần'],
    benefits: ['Bữa sáng', 'Giấy chứng nhận sau năm ca'],
    positions: [
      ['Bếp', 'Sơ chế, nấu và chia phần.'],
      ['Trao suất ăn', 'Đóng túi, đi trao và ghi số lượng.'],
    ],
    tasks: [
      'Sơ chế rau củ cho 200 suất',
      'Đóng hộp và dán nhãn',
      'Trao suất ăn tại cổng bệnh viện',
      'Vệ sinh khu bếp cuối ca',
    ],
    people: { joined: 12 },
    posts: [
      {
        day: -1,
        title: 'Ngày đầu tiên: 206 phần ăn',
        body: 'Món hôm qua là cháo thịt bằm và sữa đậu nành. Cảm ơn mười hai bạn đã có mặt từ 5 giờ sáng.',
        images: ['scene-bep'],
      },
    ],
  },
  {
    org: 'lop-hoc-dem',
    title: 'Lớp học ban đêm',
    category: 'Giáo dục',
    city: 'Cần Thơ',
    place: 'Nhà văn hóa phường Ninh Kiều',
    cover: 'cover-lop-hoc-dem',
    gallery: ['photo-xe-dap'],
    status: 'ONGOING',
    day: -20,
    lastDay: 40,
    start: '18:30',
    end: '20:30',
    capacity: 15,
    summary:
      'Dạy chữ và toán cơ bản cho 35 em phải đi làm sớm, ba buổi tối mỗi tuần.',
    description:
      'Mỗi lớp hai người đứng lớp và một người hỗ trợ. Giáo án có sẵn, bạn được dự giờ một buổi trước khi nhận lớp.',
    preparation: 'Dự một buổi hướng dẫn và cam kết ít nhất bốn tuần.',
    audience: 'Kiên nhẫn, có thể đi đều buổi tối.',
    skills: ['Đọc sách', 'Giao tiếp'],
    benefits: ['Tài liệu giảng dạy', 'Giấy chứng nhận'],
    positions: [
      ['Đứng lớp', 'Dạy theo giáo án có sẵn.'],
      ['Hỗ trợ lớp', 'Kèm từng em và điểm danh.'],
    ],
    tasks: [
      'Soạn phiếu bài tập tuần này',
      'Gọi điện cho phụ huynh em vắng',
      'Kiểm kê sách vở',
    ],
    people: { joined: 8 },
    posts: [
      {
        day: -6,
        title: 'Năm em đã đọc trôi chảy',
        body: 'Sau hai tuần, năm em đọc được trọn một trang truyện. Lớp đang cần thêm vở ô ly và bút chì.',
        images: ['photo-gay-sach'],
      },
    ],
  },
  {
    org: 'giot-hong',
    title: 'Giọt hồng cuối năm',
    category: 'Y tế',
    city: 'Hà Nội',
    place: 'Nhà thi đấu trường đại học khu Bách Khoa',
    cover: 'cover-hien-mau',
    gallery: ['scene-hop-nhom'],
    status: 'PUBLISHED',
    day: 5,
    start: '07:00',
    end: '16:30',
    capacity: 40,
    featured: true,
    summary:
      'Ngày hội hiến máu bổ sung nguồn máu trước Tết, dự kiến 500 người tham gia.',
    description:
      'Tình nguyện viên đón tiếp, hướng dẫn khai phiếu, đưa người hiến máu qua từng bàn và chăm sóc sau khi hiến. Khâu y tế do nhân viên chuyên môn phụ trách.',
    preparation:
      'Ăn sáng đầy đủ, mặc áo thoải mái. Có mặt trước 45 phút để nhận khu vực.',
    audience: 'Từ 18 tuổi, giao tiếp nhẹ nhàng.',
    skills: ['Giao tiếp', 'Sơ cứu'],
    benefits: ['Áo tình nguyện', 'Bữa trưa', 'Giấy chứng nhận'],
    positions: [
      ['Đón tiếp', 'Hướng dẫn khai phiếu và chia luồng.'],
      ['Chăm sóc sau hiến', 'Mời nước, theo dõi và báo nhân viên y tế.'],
      ['Hậu cần', 'Vận chuyển nước, quà và dọn khu vực.'],
    ],
    tasks: [
      'In 600 phiếu khai thông tin',
      'Kê bàn ghế theo sơ đồ',
      'Chuẩn bị quà cho người hiến máu',
    ],
    people: { joined: 14, pending: 5 },
    posts: [
      {
        day: -1,
        title: 'Còn chỗ cho ca chiều',
        body: 'Ca sáng đã gần đủ người. Ca chiều còn cần khoảng mười bạn ở khu chăm sóc sau hiến.',
        images: [],
      },
    ],
  },
  {
    org: 'ao-am',
    title: 'Áo ấm vùng cao',
    category: 'Cộng đồng',
    city: 'Lào Cai',
    place: 'Điểm trường bản cao xã Y Tý',
    cover: 'cover-ao-am',
    gallery: ['photo-ruong-bac-thang', 'photo-choi-ruong'],
    status: 'PUBLISHED',
    day: 12,
    lastDay: 14,
    start: '05:00',
    end: '18:00',
    capacity: 22,
    featured: true,
    summary: 'Chuyến đi ba ngày trao áo khoác, chăn và giày cho 230 học sinh.',
    description:
      'Ngày đầu gom và phân loại đồ, ngày hai vào ba điểm trường trao quà, ngày ba sửa bếp ăn bán trú. Đoàn ngủ lại nhà dân, đường núi có đoạn phải đi bộ.',
    preparation: 'Mang áo rét, giày đế bám, thuốc cá nhân và giấy tờ tùy thân.',
    audience: 'Từ 18 tuổi, sức khỏe tốt.',
    skills: ['Hậu cần', 'Chụp ảnh'],
    benefits: ['Xe đưa đón từ Hà Nội', 'Chỗ ở và ăn uống', 'Giấy chứng nhận'],
    positions: [
      ['Phân loại và vận chuyển', 'Xếp đồ theo kích cỡ, bốc xếp lên xe.'],
      ['Trao quà', 'Đo cỡ áo, trao quà và chơi cùng các em.'],
      ['Truyền thông', 'Chụp ảnh, viết bài sau chuyến đi.'],
    ],
    tasks: [
      'Phân loại áo theo kích cỡ',
      'Lập danh sách học sinh',
      'Kiểm tra xe và lộ trình',
    ],
    people: { joined: 12, pending: 6, waitlisted: 2 },
    posts: [
      {
        day: -3,
        title: 'Đã nhận 640 chiếc áo',
        body: 'Kho đang phân loại theo cỡ. Chúng mình còn thiếu giày cỡ 30 đến 34 và chăn mỏng.',
        images: ['scene-kiem-ke'],
      },
    ],
  },
  {
    org: 'lop-hoc-dem',
    title: 'Gia sư trực tuyến',
    category: 'Giáo dục',
    city: 'TP. Hồ Chí Minh',
    place: 'Trực tuyến qua lớp học video',
    cover: 'cover-gia-su',
    online: true,
    status: 'PUBLISHED',
    day: 9,
    lastDay: 65,
    start: '19:00',
    end: '20:30',
    capacity: 30,
    summary:
      'Kèm một em học sinh lớp 6 đến lớp 9 mỗi tuần hai buổi, hoàn toàn trực tuyến.',
    description:
      'Bạn được ghép với một em theo môn và lịch rảnh. Điều phối viên có mặt trong lớp học những buổi đầu để hỗ trợ.',
    preparation: 'Máy tính có camera, mạng ổn định và chỗ ngồi yên tĩnh.',
    audience: 'Vững kiến thức Toán, Văn hoặc Tiếng Anh cấp hai.',
    skills: ['Giao tiếp', 'Đọc sách'],
    benefits: ['Tài liệu và khóa hướng dẫn', 'Giấy chứng nhận'],
    positions: [
      ['Gia sư Toán', 'Kèm Toán lớp 6 đến lớp 9.'],
      ['Gia sư Tiếng Anh', 'Kèm Tiếng Anh lớp 6 đến lớp 9.'],
    ],
    tasks: ['Ghép gia sư với học sinh', 'Gửi lịch học tuần đầu'],
    people: { joined: 7, pending: 4 },
  },
  {
    org: 'nhip-song-khoe',
    title: 'Khám bệnh miễn phí cho bà con',
    category: 'Y tế',
    city: 'Gia Lai',
    place: 'Trạm y tế xã vùng biên',
    cover: 'cover-kham-benh',
    waitlistOnly: true,
    status: 'PUBLISHED',
    day: 18,
    lastDay: 19,
    start: '06:30',
    end: '16:00',
    capacity: 10,
    summary:
      'Đoàn y bác sĩ khám tổng quát, đo mắt và cấp thuốc cơ bản cho 300 người.',
    description:
      'Tình nguyện viên không chuyên hỗ trợ ghi danh, dẫn đường, đo huyết áp sau khi được tập huấn và phát thuốc theo đơn của bác sĩ.',
    preparation: 'Dự buổi tập huấn trực tuyến trước ba ngày.',
    audience: 'Ưu tiên sinh viên ngành y, dược.',
    skills: ['Sơ cứu', 'Giao tiếp'],
    benefits: ['Xe đưa đón', 'Chỗ ở', 'Giấy chứng nhận'],
    positions: [
      ['Hỗ trợ khám', 'Đo huyết áp, dẫn bệnh nhân qua từng bàn.'],
      ['Ghi danh và phát thuốc', 'Ghi sổ, soạn thuốc theo đơn.'],
    ],
    tasks: ['Soạn 300 túi thuốc cơ bản', 'Chuẩn bị phiếu khám'],
    people: { joined: 10, waitlisted: 5 },
  },
  {
    org: 'lop-hoc-dem',
    title: 'Máy tính cũ, tương lai mới',
    category: 'Giáo dục',
    city: 'TP. Hồ Chí Minh',
    place: 'Xưởng sửa chữa cộng đồng',
    cover: 'cover-may-tinh',
    status: 'PUBLISHED',
    day: 24,
    start: '08:00',
    end: '17:00',
    capacity: 20,
    summary:
      'Sửa, cài đặt và đóng gói 50 máy tính cũ gửi đến phòng tin học vùng xa.',
    description:
      'Mỗi nhóm nhận năm máy: vệ sinh, thay linh kiện, cài phần mềm học tập và dán nhãn. Người chưa biết sửa máy có thể phụ kiểm kê và đóng gói.',
    preparation: 'Mang tua vít hoặc USB nếu có.',
    audience: 'Người biết sửa máy hoặc muốn học.',
    skills: ['Làm việc nhóm', 'Hậu cần'],
    benefits: ['Bữa trưa', 'Giấy chứng nhận'],
    positions: [
      ['Kỹ thuật', 'Sửa và cài đặt máy.'],
      ['Kiểm kê và đóng gói', 'Ghi sổ, dán nhãn, đóng thùng.'],
    ],
    tasks: ['Kiểm kê linh kiện'],
    people: { joined: 5, pending: 3 },
  },
  {
    org: 'mai-am',
    title: 'Đội phản ứng nhanh mùa mưa lũ',
    category: 'Khẩn cấp',
    city: 'Quảng Trị',
    place: 'Kho cứu trợ thị xã',
    cover: 'scene-kiem-ke',
    status: 'PUBLISHED',
    day: 30,
    start: '07:00',
    end: '17:00',
    capacity: 25,
    summary:
      'Tập huấn và xếp sẵn 400 túi cứu trợ để lên đường khi có thiên tai.',
    description:
      'Buổi tập huấn gồm an toàn đường thủy, sơ cứu và quy trình phát quà. Sau đó cả đội đóng 400 túi gồm nước, đồ khô, đèn pin và thuốc.',
    preparation: 'Mang áo mưa và giày chống trượt.',
    audience: 'Có thể lên đường trong 24 giờ khi được gọi.',
    skills: ['Sơ cứu', 'Hậu cần'],
    benefits: ['Áo phao và đồ bảo hộ', 'Bữa trưa'],
    positions: [
      ['Đội tiếp cận', 'Đi thuyền, trao túi cứu trợ.'],
      ['Kho và điều phối', 'Đóng túi, ghi sổ và điều xe.'],
    ],
    tasks: ['Đóng 400 túi cứu trợ'],
    people: { joined: 6, pending: 2 },
  },
  {
    org: 'bep-chia-se',
    title: 'Phiên chợ 0 đồng',
    category: 'Cộng đồng',
    city: 'TP. Hồ Chí Minh',
    place: 'Sân nhà văn hóa quận 8',
    cover: 'scene-qua',
    status: 'DRAFT',
    day: 35,
    start: '08:00',
    end: '12:00',
    capacity: 30,
    reviewNote:
      'Bổ sung cách phát phiếu mua hàng để người dân không phải chờ lâu, rồi gửi lại giúp NOI nhé.',
    summary:
      'Gian hàng quần áo, gạo và đồ dùng học tập miễn phí cho 200 gia đình.',
    description:
      'Mỗi gia đình nhận phiếu và tự chọn món cần dùng tại sáu gian hàng.',
    preparation: 'Đến trước một giờ để dựng gian hàng.',
    audience: 'Mọi người.',
    skills: ['Giao tiếp', 'Hậu cần'],
    benefits: ['Bữa trưa'],
    positions: [['Gian hàng', 'Bày hàng và hướng dẫn người dân.']],
    tasks: [],
    people: { joined: 0 },
  },
  {
    org: 'sach-cho-em',
    title: 'Thư viện xe đạp',
    category: 'Giáo dục',
    city: 'Đồng Tháp',
    place: 'Các xóm ven kênh',
    cover: 'photo-xe-dap',
    status: 'PENDING_REVIEW',
    day: 28,
    start: '08:00',
    end: '11:00',
    capacity: 14,
    summary: 'Mười chiếc xe đạp chở sách đến tận xóm nhỏ mỗi sáng Chủ nhật.',
    description:
      'Mỗi xe chở 40 cuốn sách, hai bạn tình nguyện đạp đến một xóm, trải chiếu đọc cùng các em rồi cho mượn đến tuần sau.',
    preparation: 'Đạp xe được 8 km, mang nón và nước.',
    audience: 'Yêu sách và yêu trẻ nhỏ.',
    skills: ['Đọc sách', 'Giao tiếp'],
    benefits: ['Nước uống', 'Giấy chứng nhận'],
    positions: [['Người đạp xe kể chuyện', 'Chở sách và đọc cùng các em.']],
    tasks: [],
    people: { joined: 0 },
  },
  {
    org: 'mam-xanh',
    title: 'Ươm rừng đầu nguồn',
    category: 'Môi trường',
    city: 'Quảng Ngãi',
    place: 'Vườn ươm xã miền núi',
    cover: 'photo-uom-cay',
    status: 'CANCELLED',
    day: 8,
    start: '07:00',
    end: '11:00',
    capacity: 25,
    summary: 'Ươm 2.000 cây giống cho mùa trồng rừng năm sau.',
    description: 'Đóng bầu đất, gieo hạt và che lưới vườn ươm cùng bà con.',
    preparation: 'Mang găng tay và ủng.',
    audience: 'Mọi người.',
    skills: ['Làm việc nhóm'],
    benefits: ['Bữa trưa'],
    positions: [['Đóng bầu và gieo hạt', 'Trộn đất, đóng bầu và gieo hạt.']],
    tasks: [],
    people: { joined: 0 },
  },
];

/** Tỉ lệ gây quỹ, ảnh và báo cáo chi tiêu của các quỹ có sẵn trong demo-data. */
export const demoFunds: {
  title: string;
  share: number;
  cover?: string;
  gallery: string[];
  spending?: {
    day: number;
    title: string;
    body: string;
    amountVnd: number;
    receipt: string;
  };
  update?: { day: number; title: string; body: string; images: string[] };
}[] = [
  {
    title: 'Quỹ dự phòng cộng đồng',
    share: 0.22,
    cover: 'scene-trao-tay',
    gallery: ['scene-kiem-ke'],
  },
  {
    title: 'Bữa cơm sẻ chia',
    share: 0.78,
    gallery: ['scene-bep'],
    spending: {
      day: -9,
      title: 'Mua thực phẩm đợt 1',
      body: 'Gạo, rau củ, thịt và hộp giấy cho 500 suất ăn đầu tiên.',
      amountVnd: 5_750_000,
      receipt: 'receipt-meals',
    },
    update: {
      day: -6,
      title: '500 suất ăn đã đến tay bà con',
      body: 'Mỗi trưa thứ Ba, Năm, Bảy bếp trao khoảng 60 suất tại bến xe và khu nhà trọ.',
      images: ['scene-bep'],
    },
  },
  {
    title: 'Tiếp bước đến trường',
    share: 0.7,
    gallery: ['photo-gay-sach', 'photo-ke-sach'],
    spending: {
      day: -12,
      title: 'Sách và kệ cho điểm trường đầu tiên',
      body: '120 đầu sách thiếu nhi, hai kệ gỗ và chi phí vận chuyển.',
      amountVnd: 5_700_000,
      receipt: 'receipt-books',
    },
  },
  {
    title: 'Gieo mầm xanh',
    share: 0.52,
    gallery: ['photo-trong-cay', 'photo-dat-trong'],
    spending: {
      day: -15,
      title: 'Cây giống và dụng cụ',
      body: '200 cây giống, phân hữu cơ và cọc tre cho sân trường.',
      amountVnd: 5_130_000,
      receipt: 'receipt-trees',
    },
    update: {
      day: -8,
      title: 'Hàng cây đầu tiên đã bén rễ',
      body: '87 cây được trồng dọc sân trường, mỗi lớp nhận chăm một hàng.',
      images: ['photo-trong-cay'],
    },
  },
  { title: 'Nhịp cầu yêu thương', share: 0.41, gallery: ['scene-qua'] },
  {
    title: 'Chung tay sau bão lũ',
    share: 0.57,
    gallery: ['scene-kiem-ke'],
    update: {
      day: -4,
      title: 'Chuyến hàng thứ hai đã rời kho',
      body: 'Đoàn mang nước sạch, đèn pin và đồ khô đến ba thôn còn bị chia cắt.',
      images: ['scene-kiem-ke'],
    },
  },
  {
    title: 'Sưởi ấm mùa đông',
    share: 0.66,
    gallery: ['photo-ruong-bac-thang'],
    spending: {
      day: -7,
      title: 'Áo khoác và chăn đợt 1',
      body: '40 áo khoác trẻ em, 20 chăn lông và chi phí vận chuyển lên vùng cao.',
      amountVnd: 11_900_000,
      receipt: 'receipt-coats',
    },
  },
  {
    title: 'Điều trị cho bé Minh',
    share: 0.48,
    gallery: [],
    spending: {
      day: -5,
      title: 'Tạm ứng viện phí đợt 1',
      body: 'Tạm ứng viện phí, thuốc và vật tư theo bảng kê của gia đình.',
      amountVnd: 14_350_000,
      receipt: 'receipt-medical',
    },
    update: {
      day: -2,
      title: 'Bé Minh đã qua đợt điều trị đầu',
      body: 'Gia đình báo bé ăn ngủ tốt hơn. Bác sĩ hẹn tái khám sau hai tuần.',
      images: [],
    },
  },
  { title: 'Mái ấm cho bà Năm', share: 0.35, gallery: [] },
  {
    title: 'Bữa ăn cho em nhỏ vùng cao',
    share: 0.44,
    gallery: ['photo-choi-ruong'],
  },
];

export const demoCompanion = {
  title: 'Đồng hành cùng NOI',
  category: 'Vận hành NOI',
  cover: 'cover-dong-hanh',
  summary: 'Góp chi phí máy chủ, hỗ trợ người dùng và xác minh chiến dịch.',
  description:
    'Khoản đóng góp dùng cho máy chủ, lưu trữ, hỗ trợ người dùng và đi thực địa xác minh chiến dịch. Khoản này tách riêng với tiền gây quỹ của các chiến dịch.',
  goalAmountVnd: 30_000_000,
  share: 0.38,
};

export const donorMessages = [
  'Mong mọi điều tốt lành đến với bà con.',
  'Góp một chút, mong đủ một bữa ấm.',
  'Cảm ơn các bạn tình nguyện viên.',
  null,
  'Chúc các em luôn khỏe mạnh.',
  null,
  null,
  'Cả nhà mình cùng ủng hộ.',
  'Cố gắng lên nhé!',
  null,
  'Thương lắm miền Trung.',
  'Gửi các em mùa đông ấm.',
  null,
  'Tháng sau mình góp tiếp.',
];

export const motivations = [
  'Mình muốn góp sức và gặp những người bạn cùng sở thích.',
  'Mình từng tham gia hoạt động tương tự và rất thích.',
  'Nhà mình gần đây nên đi lại thuận tiện.',
  'Mình muốn học thêm kỹ năng làm việc nhóm.',
  'Mình rảnh trọn ngày hôm đó, việc gì cũng làm được.',
  'Bạn mình giới thiệu, mình muốn thử một lần.',
];
