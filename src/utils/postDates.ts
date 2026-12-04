import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import config from "@/config";
import { resolveTimezone } from "./resolveTimezone";

dayjs.extend(utc);
dayjs.extend(timezone);

type DateFields = {
  publishedAt: string | Date;
  updatedAt?: string | Date | null;
  timezone?: string;
};

/**
 * 一篇文章的发布、更新日期，按文章（没写就按站点）的时区读。
 * 更新日期不比发布日期晚一天以上（同一天、更早、没写）就当没有更新。
 * `latest` 是更新日期，没有更新就是发布日期。
 */
export function postDates({ publishedAt, updatedAt, timezone: tz }: DateFields) {
  const zone = resolveTimezone(tz ?? config.site.timezone);
  const published = dayjs(publishedAt).tz(zone);
  const candidate = updatedAt ? dayjs(updatedAt).tz(zone) : undefined;
  const updated =
    candidate && candidate.format("YYYY-MM-DD") > published.format("YYYY-MM-DD")
      ? candidate
      : undefined;
  return { published, updated, latest: updated ?? published };
}

// 2026 年 11 月 30 日
export const formatDate = (d: dayjs.Dayjs) => d.format("YYYY 年 M 月 D 日");
