export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];

export const LEAD_STATUS_META = {
  NEW: {
    label: 'Mới tiếp nhận',
    short: 'Mới',
    columnBg: 'bg-slate-100/80 border-slate-200',
    headerBadge: 'bg-slate-700 text-white',
    pill: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  CONTACTED: {
    label: 'Đã liên hệ',
    short: 'Đã liên hệ',
    columnBg: 'bg-sky-50/70 border-sky-200',
    headerBadge: 'bg-sky-600 text-white',
    pill: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  QUALIFIED: {
    label: 'Tiềm năng cao',
    short: 'Tiềm năng',
    columnBg: 'bg-amber-50/70 border-amber-200',
    headerBadge: 'bg-amber-500 text-white',
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CONVERTED: {
    label: 'Đã chốt đăng ký',
    short: 'Đã chốt',
    columnBg: 'bg-emerald-50/70 border-emerald-200',
    headerBadge: 'bg-emerald-600 text-white',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  LOST: {
    label: 'Thất bại / Tạm dừng',
    short: 'Thất bại',
    columnBg: 'bg-rose-50/60 border-rose-200',
    headerBadge: 'bg-rose-500 text-white',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const LEAD_SOURCES = ['FACEBOOK', 'ZALO', 'WEBSITE', 'WALK_IN', 'REFERRAL', 'OTHER'];

export const LEAD_SOURCE_LABELS = {
  FACEBOOK: 'Facebook Ads',
  ZALO: 'Zalo OA',
  WEBSITE: 'Website',
  WALK_IN: 'Trực tiếp',
  REFERRAL: 'Giới thiệu',
  OTHER: 'Nguồn khác',
};

export const INTERACTION_TYPES = ['CALL', 'MESSAGE', 'MEETING', 'EMAIL'];

export const INTERACTION_TYPE_LABELS = {
  CALL: 'Gọi điện',
  MESSAGE: 'Nhắn tin',
  MEETING: 'Gặp mặt',
  EMAIL: 'Email',
};
