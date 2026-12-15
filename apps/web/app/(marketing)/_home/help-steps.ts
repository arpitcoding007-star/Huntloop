import { Bell, Briefcase, Building2, Check, Database, Download, FileText, FlaskConical, Globe, Lock, Mail, MessageSquareReply, PencilLine, Radar, Rss, Send, ShieldCheck, Target, Trash2, Undo2, type LucideIcon } from "lucide-react";

/**
 * A row of small pictures beside the answers people open most (owner, 15 Dec
 * 2026). Each restates its answer and adds nothing to it, so an answer that
 * changes in help-items.ts must be checked here. `ordered` draws arrows: one
 * thing after another, rather than a set.
 */
export interface HelpSteps {
  ordered: boolean;
  steps: readonly (readonly [LucideIcon, string])[];
}

export const HELP_STEPS: Readonly<Record<string, HelpSteps>> = {
  "What is Huntloop?": {
    ordered: true,
    steps: [[Radar, "Finds a company"], [FileText, "Records the reason"], [Target, "Scores it"], [PencilLine, "Drafts"], [Check, "You approve"]],
  },
  "How do I start?": {
    ordered: true,
    steps: [[Mail, "Your email"], [Building2, "Your company"], [Target, "Your ideal customer"], [Radar, "First search"]],
  },
  "Where does the data come from?": {
    ordered: false,
    steps: [[Globe, "Websites"], [Briefcase, "Job boards"], [Rss, "Feeds"], [FileText, "Your files"], [Database, "Licensed data"]],
  },
  "Does Huntloop get better over time?": {
    ordered: true,
    steps: [[MessageSquareReply, "Your outcomes"], [Bell, "A proposed change"], [Check, "You approve"], [FlaskConical, "It is tested"], [Undo2, "Kept or undone"]],
  },
  "Can it email people without me?": {
    ordered: true,
    steps: [[PencilLine, "Draft"], [ShieldCheck, "Waits for you"], [Send, "Sent"]],
  },
  "Is my data private?": {
    ordered: false,
    steps: [[Lock, "Kept apart"], [Download, "Yours to export"], [Trash2, "Yours to erase"]],
  },
};
