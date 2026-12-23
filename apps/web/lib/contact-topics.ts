/**
 * What a message on /contact can be about. The label is what the visitor
 * picks and what the subject line of the email says. Plain data, because the
 * form in the browser and the check on the server both read it.
 */
export const CONTACT_TOPICS = [
  { value: "product", label: "A question about Huntloop" },
  { value: "account", label: "Help with my account" },
  { value: "privacy", label: "My personal data" },
  { value: "security", label: "A security problem" },
  { value: "other", label: "Something else" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];

export const CONTACT_MESSAGE_MIN = 10;
export const CONTACT_MESSAGE_MAX = 4000;
