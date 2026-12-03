import type { CollectionEntry } from "astro:content";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import config from "@/config";
import { resolveTimezone } from "./resolveTimezone";

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Determines whether a post is eligible to be listed/rendered.
 *
 * - In dev, shows every post, drafts included (cards mark them as drafts),
 *   to make authoring easier
 * - In production, excludes drafts, and posts whose `publishedAt` falls on a
 *   later calendar day than the build date, both read in the site (or
 *   per-post) timezone
 *
 * Publishing is day-granular by design: a post becomes visible on its
 * `publishedAt` day, not at a time of day. `Datetime.astro` uses the same
 * timezone, so the byline shows that day unless a later `updatedAt` is set.
 */
export function postFilter({ data }: CollectionEntry<"posts">) {
  if (import.meta.env.DEV) return true;
  if (data.draft) return false;

  const tz = resolveTimezone(data.timezone ?? config.site.timezone);
  const publishDay = dayjs(data.publishedAt).tz(tz).startOf("day");
  const buildDay = dayjs().tz(tz).startOf("day");

  return !publishDay.isAfter(buildDay);
}
