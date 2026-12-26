/**
 * Client-side mirror of SQL public.scrub_contact_info(text).
 * Masks emails, URLs, @handles, and phone numbers (7+ digits allowing spaces/dashes/+91).
 */
export function scrubContactInfo(text: string): string {
  if (!text) return text;

  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[hidden]")
    .replace(/(https?:\/\/|www\.)\S+/gi, "[hidden]")
    .replace(/(^|\s)@[A-Za-z0-9._-]+/g, "$1[hidden]")
    .replace(/(\+?91[\s.-]?)?(\d[\s.-]*){7,}/g, "[hidden]");
}

export function hasContactInfo(text: string): boolean {
  if (!text) return false;
  return scrubContactInfo(text) !== text;
}

export const CONTACT_SCRUB_NOTICE =
  "Phone numbers and names are removed automatically.";
