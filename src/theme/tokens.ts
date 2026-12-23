// NOI web palette, enriched pink/blue for mobile at user request.
export const theme = {
  buttons: {
    // Tông nhẹ, dùng cho mọi nút chính. Chữ trên nút luôn lấy label/labelSmall để độ đậm giống nhau.
    gradient: ['#DE5A9C', '#A468CF', '#3D85E6'],
    pressedGradient: ['#CD4B8D', '#9457C0', '#3176D6'],
    label: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
    labelSmall: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
    disabledGradient: ['#E8BFD5', '#D0C0E4', '#BDD2EE'],
    text: '#41466B',
    primaryText: '#FFFFFF',
    secondaryBackground: '#EEF0FA',
    border: '#D9DDED',
    disabledBackground: '#E5E7EB',
    disabledText: '#57537A',
  },
  colors: {
    primary: '#AE2A8A', primaryInk: '#8F2F78', primarySoft: '#FDEBF6', selectedBorder: '#EBA4D0', onPrimary: '#FFFFFF',
    text: '#1B2A4E', muted: '#4F5C72', subtle: '#66728A',
    surface: '#FFFFFF', border: '#DEE3F0', background: '#EEE5FA',
    blue: '#1F66AC', blueBorder: '#B9CBEC', violet: '#6F55B5',
    success: '#246B49', warning: '#D98A1F', warningInk: '#8A5714', warningBorder: '#EFCB86', danger: '#B12E46',
  },
  // Nền nhạt cho thẻ, nhãn và vòng tròn biểu tượng.
  soft: {
    neutral: '#F4F5FB', track: '#E3E6F1',
    pink: '#FDEBF6', pinkStrong: '#F9D3EA', blue: '#EAF2FF', blueStrong: '#CFE1FB', violet: '#F1ECFC', violetStrong: '#DED4F6',
    success: '#E5F5EC', successStrong: '#CBEBD8', warning: '#FFF3DC', warningStrong: '#FFE4AE', danger: '#FDEBEE',
  },
  // page: mọi trang chức năng; pale: trang đọc có ảnh minh họa; panel: khung mở đầu trong trang.
  gradients: { profile: ['#F4BFE3', '#E7D8F8', '#BEDFFF'], splash: ['#F0569F', '#9B55CF', '#3B82F0'], page: ['#FBDCEC', '#EEE5FA', '#DAEBFF'], pale: ['#FFF6FB', '#F8F5FF', '#F1F7FF'], panel: ['#FDE6F3', '#EEE9FC', '#E1EEFF'] },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 12, md: 20, pill: 999 },
} as const;


