type Options<T> = T & { locale?: string };
type DateValue = Date | string | number;
export function createFormat(language: string, timezone: string) {
  const temporal = (v: DateValue, options: Options<Intl.DateTimeFormatOptions> = {}) => {
    const { locale = language, ...settings } = options;
    return new Intl.DateTimeFormat(locale, { timeZone: timezone, ...settings }).format(new Date(v));
  };
  const number = (value: number, options: Options<Intl.NumberFormatOptions> = {}) => {
    const { locale = language, ...settings } = options;
    return new Intl.NumberFormat(locale, settings).format(value);
  };
  return {
    date: temporal,
    time: (value: DateValue, options?: Options<Intl.DateTimeFormatOptions>) =>
      temporal(value, { hour: "2-digit", minute: "2-digit", ...options }),
    dateTime: (value: DateValue, options?: Options<Intl.DateTimeFormatOptions>) =>
      temporal(value, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        ...options,
      }),
    number,
    currency: (value: number, currency: string, options?: Options<Intl.NumberFormatOptions>) =>
      number(value, { style: "currency", currency, ...options }),
    percent: (value: number, options?: Options<Intl.NumberFormatOptions>) =>
      number(value, { style: "percent", ...options }),
    relativeTime: (
      value: number,
      unit: Intl.RelativeTimeFormatUnit,
      options: Options<Intl.RelativeTimeFormatOptions> = {},
    ) => {
      const { locale = language, ...settings } = options;
      return new Intl.RelativeTimeFormat(locale, settings).format(value, unit);
    },
  };
}
