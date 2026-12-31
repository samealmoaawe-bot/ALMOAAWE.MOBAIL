// يحوّل الأرقام العربية إلى لاتينية ويحذف ما عدا الأرقام
export const digits = (v: string) =>
  v.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "");
