# Changelog

All notable changes to Huntloop are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/). What exists today, and its status,
is in `docs/status/README.md` and the generated feature reference. This file
is published at /changelog and in What's new, with internal ids and file paths
removed; never name a missing production secret or an open vulnerability here.

## [Unreleased]

## [0.32.0] – 2026-12-31

### Added
- **Huntloop reads what companies announce themselves.** For every company you have an open opportunity with, it checks their own news and blog pages every two days and files what happened, with the date and the sentence that says so. An old event in a new article keeps its old date.

### Changed
- **"Why now" says what changed and why it matters for what you sell.** When something happened recently, the reason is written from your offer and the dated facts on file, and always cites one of them. It can use a change outside your list of buying triggers when that change bears on what you sell. When nothing is recent it says so and uses none of your AI allowance.

### Fixed
- **Buying triggers are matched on what happened, not on shared words.** A custody deal is no longer called a stablecoin launch, and a compliance hire is no longer called a licence.
- **Dates written like "Nov 4, 2026" are understood.**
- **One quotation that cannot be found on the page no longer discards the other news from it.**

## [0.31.2] – 2026-12-31

### UI and UX
- **Less empty space at the top.** Sections, cards and titles on the public pages start closer to what is above them, with one even gap under every heading. Cards in the workspace start their text at the same distance from the top as from the side.

## [0.31.1] – 2026-12-31

### UI and UX
- **The home page shows what Huntloop does.** The first screen follows one company from the event that was spotted, through the fit, the message and your approval, to the reply. You can pause it.

## [0.31.0] – 2026-12-31

### Added
- **Performance shows how each figure moved.** Found, contacted, replied, meetings and won each draw their own days against the period before. Choose a day to see the companies behind it.
- **See how fast companies answer, and when.** Performance groups companies by the week you first contacted them, and shows which weekdays and hours answers arrive in your own time zone.
- **AI spend over 7, 30 or 90 days.** Spend, runs, cache rate and failures are drawn day by day against the period before.
- **The outreach log shows what came of each day.** Reach-outs are drawn by day as replied, waiting or no response.
- **Who has what.** Assignments opens with each person's open work, split by priority.

### UI and UX
- **A calmer Huntloop, everywhere.** Larger type, one menu, rounded lists, softer shadows and a black dark mode. Every screen was redrawn, on desktop and phone.
- **One menu instead of two.** Today, Needs you and Pipeline first, then what you can find, then how it is going. A place's other pages are behind its name.
- **Work without leaving the list.** Opportunities, Needs you and the inbox open what you choose beside the list. Approve a draft or answer a reply there, and the next one opens.
- **Sending asks once more.** Approving a draft shows who it goes to before anything leaves.
- **Performance answers in sentences.** Slide along the chart to read each day. When answers come, which channel brings them and what is open each have a card. Share it as a link, a PDF or a spreadsheet.
- **Drag deals between stages,** or press “Move to”.
- **What we've learned starts with your own numbers,** a sentence and a picture for each.
- **New hunt.** Start one from anywhere with +, and see what it costs at most before it runs.
- **Pop-ups take less of a phone.** Sheets are as tall as what is in them, and longer ones start with what you use most. Getting started is half as tall, too.
- **Settings are grouped lists.** On and off are switches, and every form reads as rows.
- **The assistant opens over the page,** with Loop inside it and help for the page you are on.
- **Search, filters and new requests open as sheets.**
- **Signing in and setting up ask one thing at a time.**
- **A new home page.**
- **Text is larger and easier to read.** Working text, notes, labels and buttons all grew, small capitals became plain words, and light grey text is darker.
- **Prospect demand ranks its themes** by the number of deals that raised them.
- **Jobs that failed for the same reason are one card,** which opens to each job.

### Fixed
- **Reply rates from small groups look as uncertain as they are.** Each rate shows the range it could really be, and a change is a percentage only when there is enough to compare with.
- **“Opportunities left” is one number everywhere.** The menu now counts by the month, as your plan does, and agrees with Usage and spend.
- **Fields on a phone have room for their answers.** Logging a touch, adding to a campaign, two-step sign-in and drafting from a website no longer squeeze a field beside a button, and buttons in pop-ups stand clear of the form.
- **The Team and Assignments pages name the workspace,** not its web address.

## [0.30.0] – 2026-12-28

### Added
- **Huntloop explains your business like someone who knows your industry.** “Here's what I understood” now names the kind of company you are, how your offer works from start to finish, each kind of customer and what they come to you for, what sets you apart from the usual way of doing it, and how your products lead into each other. It uses your industry's own terms and makes each one clear as it goes. It is on Business knowledge too.
- **Every product says how it works and what sets it apart.** Each one also shows its place in your range. You can correct all of it.
- **Scoring, emails and the assistant use what sets you apart.** If you have not written how you differ yourself, they take it from this. Your own words always come first.

### Fixed
- **No product is written up without its page.** When a website answered slowly, a product could get a thin description with its price missing. It now waits for its page.

## [0.29.0] – 2026-12-28

### Added
- **Everything you sell, listed and explained.** Getting started now shows every product and service on your website, in plain words. Open one to see what it does, who it is for, the problem it solves, what it costs if you publish a price, whether it can be used today, and the pages it came from. The list fills itself in after your website is read. It also sits on Business knowledge, where you can correct, add or remove a product, and reading the site again keeps your changes.
- **Huntloop uses your whole range.** Scoring, first emails, the customer profile and the assistant now know each of your products, so they can say which one fits a company. Ask the assistant what one of them does or costs.

### UI and UX
- **“Here's what I understood” reads like somebody understood it.** It explains your business as a whole: what it does, who buys, the problem they have, how the money comes in and how the products fit together. It no longer repeats sentences from your website.

## [0.28.0] – 2026-12-23

### Added
- **A pricing page.** Huntloop is free today and nothing is on sale. The page says what a free workspace includes, what is counted and what happens at a limit. The amounts are read from the same place the product checks them, so the two can't disagree.

## [0.27.5] – 2026-12-23

### Fixed
- **A company can open the page that removes it.** The page where a company takes itself out of Huntloop's shared record answered “not found” to anyone who was signed out. It opens without an account again, as it says.

### Engineering
- **A contact page, ready to open.** Anyone will be able to write to us without an account. It appears, with its link in the footer, once the inbox that receives the messages is set. A new test opens every public page the way a signed-out visitor does.

## [0.27.4] – 2026-12-23

### UI and UX
- **A shorter menu to start with.** A new workspace sees Home, Discover, Outreach and Settings. Pages with nothing in them yet wait together under More, and each moves to its own place once there is something to show. Search still finds every page.

## [0.27.3] – 2026-12-23

### Fixed
- **“Done” means it was saved.** Deleting a conversation, marking a company not a fit, forgetting a preference, rejecting a draft and setting a next step now tell you when a part could not be saved.
- **An opt-out is never lost.** If a request to stop can’t be written down at once, the reply is taken up again until it is. A sequence held because your CRM knows the customer stays held.

## [0.27.2] – 2026-12-23

### Fixed
- **Finding, scoring and learning wait out a hiccup.** When something can’t be read for a moment, a company is no longer scored without your rules or its evidence, a search no longer starts over and pays for the same results, and an analysis you asked for says it failed instead of saying there is too little to learn from.
- **HubSpot gets nothing that couldn’t be checked first.** A deal, a company or a person waits until their details can be read.

## [0.27.1] – 2026-12-23

### Changed
- **A page that couldn’t load says so.** When Huntloop can’t read something, the page now tells you that and offers to try again, instead of looking empty. Settings no longer open on default values that could be saved over yours.

### Fixed
- **“Try again” asks again.** On a page that failed to load, the button only redrew the same error.
- **Your workspace is no longer “not found” during a brief outage,** and nobody who already has a workspace is sent to set up another.
- **Downloads are complete or they fail.** A copy of your own data, or a project’s, could leave out a part that couldn’t be read without saying so.
- **Sequences and replies wait out a hiccup.** A step, a company name or a conversation that couldn’t be read for a moment could end a sequence early, put “this company” in an email, or lose track of a reply. Huntloop now asks again on the next run.

## [0.27.0] – 2026-12-23

### Added
- **Send a test alert.** Under Settings → Integrations, an admin can post a test message to the connected Slack channel or webhook and see at once whether it arrived.
- **Copy a draft.** A draft waiting in the Inbox can be copied with its subject, for sending from your own mail app before a mailbox is connected.

### UI and UX
- **Plain words where something isn't switched on.** Screens that wait for a part of Huntloop to be turned on now say what is waiting and that your work is kept, instead of naming settings only an operator can change. Pointers to settings use the names in the menu.
- **Readable choices.** The stage, reply, conversation status and role menus show "Qualified", "Meeting requested" or "Member" rather than the stored value, and "ICP" is written as "customer profile".
- **One page for what the assistant can do.** What it does, what it reads and what it never touches are together under Learn → What it can do. It replaces AI context and Assistant settings, and the old address still works.
- **A shorter changelog.** The changelog and What's new show the five latest releases; earlier ones have a page of their own.
- **Steadier page widths.** Work pages use three widths instead of nine, so moving between them no longer shifts the content.
- **Setup on a phone.** The header stays on one line.

### Performance
- **The home page asks less of the database.** It asks nothing at all for a visitor who isn't signed in.

### Security
- **Privacy checks refuse when they cannot answer.** If the list of people who asked not to be contacted, or to be removed, can't be read, contact lookups and drafting now stop and try again.
- **Mailbox notices can't be written by a link.** The message shown after connecting a mailbox is no longer taken from the address, and your email address no longer appears in it.
- **How to keep our reader off a website.** The data requests page says what HuntloopBot does and how to block it.

### Fixed
- **Alerts reach you even when someone else's address hangs.** One Slack or webhook address that never answered could hold up every other workspace's alerts. Each address now has its own line, and one that doesn't answer is asked once per run.
- **Nothing is dropped when the database hiccups.** An alert, a usage notice, a join request or an approval notice that could not be read or sent is now tried again. Before, it could be marked as done.
- **"Used today's allowance" only when it is.** If a mailbox's allowance could not be read, an approved email was held until the next day. It now waits fifteen minutes.
- **The closing mark on the home page moves again.** Its animation had stopped running.
- **The changelog follows your theme.** It was dark for everyone, whatever you had chosen.
- **The home page no longer jumps while it loads.** The pictures at the top were drawn full size and shrunk once scripts arrived, so the page moved and a menu link pressed early landed in the wrong place. They are now drawn at their final size.
- **Search engines can see our pages as you do.** The styles and images that draw a public page were closed to them.

## [0.26.0] – 2026-12-22

### Added
- **One person, one contact.** When two contacts at one company share a name or a LinkedIn profile, People says so and opens Duplicates, where you see both side by side and keep the more complete one. Their addresses, history, lists and deals move to the one you keep, and an old link to the other still finds them. Undo puts everything back. Two people who only share a name can be kept apart, and are not suggested again.
- **Alerts in Slack or your own webhook.** Under Settings → Integrations, an owner or admin can connect one Slack channel and one webhook. Each is told when an opportunity turns hot and, if you choose, gets a daily summary of new hot and warm opportunities. Messages name the company and why it matters, never a person, and nothing is sent from members-only projects. Webhook requests are signed, so your service can check they came from Huntloop. An address inside a private network is refused, and an address that keeps failing is switched off with the reason shown.

### Fixed
- **A deal is won once.** Pressing Won twice in quick succession, or reporting the outcome of an Exchange introduction twice, could record the same win, loss, meeting or proposal twice, and Performance counted both. Each is now recorded once per opportunity, and any doubles already recorded were removed.
- **Verified email on People.** The People list now counts an address as verified by the same rule as the rest of the app, and no longer counts an address that was removed.

## [0.25.1] – 2026-12-21

### Fixed
- **Why this person keeps up with the news.** The saved reason for a contact is now rewritten when new evidence names them, or when the claim it quoted is replaced, so an assistant you connect reads the same reason you see on the opportunity. The contact and their fit score stay as they were.

## [0.25.0] – 2026-12-21

### Added
- **Already in your CRM? Checked before the first email.** With HubSpot connected, Huntloop asks it about a company before writing the opening message of a campaign. If the company is already a customer, or somebody has an open deal with it, nothing is written: the contact is held with the reason, and you choose Resume or Stop. Deals Huntloop pushed itself and lost deals do not hold anything, and a company you resume is not asked about again.

### Fixed
- **Imports no longer merge strangers.** A spreadsheet row whose website was a LinkedIn page, a WhatsApp link or a marketplace listing was filed under that site, so unrelated companies became one. Such rows are now counted as unusable, and Add company asks for the company's own domain. News that names a company through its LinkedIn page is now filed under the company, too.
- **Erasing a person mentions their copy in HubSpot.** If Huntloop had sent the contact to your HubSpot, the erasure now says so and gives the contact's number to delete there.
- **A contact you stop stays stopped.** If you stopped or paused someone at the moment the engine was working through its list, their next email could still be drafted. It now checks again just before writing.
- **What your CRM says stays with you.** The stage of a deal in HubSpot is kept as evidence on the opportunity, and AI-written emails could draw on it. They no longer can.
- **Open map data searches find the trade asked for.** A search for "auditorium seating" listed music and audio shops, because "auditorium" and "audio" start alike; a search for "accounting software" listed accountants, because "software" was set aside as a generic word. A shared beginning now has to cover most of the word searched for, and a search for a kind of software only lists places that make software. On the same data, the first search went from 142 places to the 17 auditoriums, and the second from 194 to 5; searches for dentists, cosmetics, machining and software companies are unchanged.

## [0.24.0] – 2026-12-20

### Added
- **Condition steps that check something.** A sequence can again have a Condition step, and now it is checked: continue only if the company has a new signal within a number of days, only if the opportunity is still hot or warm, or only if the recipient's address is verified. If it does not hold, that contact's sequence stops there and says why; if it holds, the next step follows after the delay. Condition steps saved before this are still plain waits and are shown as waits.

## [0.23.0] – 2026-12-20

### Added
- **Deals pushed to HubSpot carry the score taken apart.** A new "Huntloop: score reasons" property says which dimension is strongest, which is weakest and which were not measured, such as "Strongest: Trigger freshness (96). Weakest: Decision-maker accessibility (71). Not measured: Buying likelihood." A rep sees why the number is what it is without opening Huntloop.
- **Push a selection to HubSpot in one press.** On Opportunities, tick the ones worth a CRM record and choose Push to HubSpot (shown only when HubSpot is connected). Each is pushed as its own deal over the next few minutes, exactly as from its own page; introductions are never pushed.
- **Needs you spots a stalled deal with a fresh reason.** A contacted deal nobody has touched for two weeks, at a company with a new signal since that last touch, now appears as "Fresh reason": how long it has been still, what is new, and how recent. It replaces "Gone quiet" for that deal, because there is now something new to say.

## [0.22.0] – 2026-12-20

### Added
- **Loop, Huntloop's detective, replaces the corner companion.** A pixel-art detective in a navy coat and a brand-blue scarf now sits in the corner of every workspace page. It shows the work you start while it runs (researching with a magnifier, scanning a website, finding contacts, adding to your CRM, sending) and how it ended, and otherwise rests. A finish such as a check being drawn or a message being launched plays only once the app has the answer; work that is only queued for the background ends with a small flag, not a celebration. It dozes after a long quiet and wakes when you return. Click it for help with the page.
- **Choose how Loop appears.** Settings → You → Loop offers Full motion, Reduced motion, Paused (with Resume), Static and Hidden, and whether the corner shows it always or only while something is happening. Your device's reduced-motion setting is respected. The choice is saved to your account, so it follows you to other devices. Hidden removes Loop everywhere, with nothing left running.
- **Loop in more places.** It thinks while Ask Huntloop writes an answer and appears in empty, no-results and error states.
- **Deals pushed to HubSpot carry the signal's date.** A new "Huntloop: signal date" property holds the date of the newest signal behind the opportunity, so a rep can see how old the reason is and filter or sort deals by it in HubSpot. It is set on every push and never cleared.
- **A score's strongest and weakest dimension, in one line.** The score panel now starts with them, such as "Strongest: Trigger freshness (96). Weakest: Decision-maker accessibility (71)", above the full breakdown.

### Fixed
- **The score and priority panels open beside their trigger.** On pages that scroll, such as Opportunities, the panel could open about 400px below the score, off the screen. It now always opens next to it.
- **Sequences no longer offer a Condition step.** It was listed in the step editor but always behaved as a plain wait, because no condition was ever checked. Existing condition steps are shown, and saved, as the waits they are.

## [0.21.2] – 2026-12-17

### Changed
- **The changelog reads as release notes.** Internal tracking ids and references to internal documents are left out of the public changelog and What's new.

### UI and UX
- **Campaign autonomy says what each level does.** "Notify only" and "Autonomous" now say they send the same way as "Approve exceptions" for now, instead of describing notices and adapting that do not exist. "Approve exceptions" says it sends only to verified addresses and hands back a draft that fails its checks.
- **The opportunity list's Why now column no longer squeezes.** On a laptop it was left about 90px, so "3 days ago" broke over three lines and every row grew tall. It now has a fixed width and keeps the age on one line. The four dots beside the age, which nothing explained, are gone: the age is written out, green when it is recent, with Stale on old ones, and the trigger reads "Hiring" rather than "hiring". The same dots left the Intelligence page.

### Security
- **Public endpoints and logs say less about the deployment.** The job runner's endpoint no longer tells an anonymous caller why it is unavailable, and the scheduled production checks no longer print which settings are missing or any job's details into their logs.

### Documentation
- **One public source of truth.** `docs/` now holds only public material, every page labelled Public. The status page says what is operational, built but switched off, planned and discontinued. The README, contributing guide, conventions, architecture counts, AI routes and engine handlers match the code. Internal runbooks, audits, decisions, plans, legal workings and superseded master documents moved out of the public repository.
- **The capability catalogue and product screens are current.** The catalogue adds nightly backups, low-cost mode and three planned items, and says /discover is switched off; the product screens were recaptured on 17 December with a new one of Matches. The Product Overview's builder moved out of the public repository.

## [0.21.1] – 2026-12-16

### Changed
- **The website claims only what Huntloop can show.** The example numbers now match what outreach really gets: six replies from 92 messages, not 28, and a learning test whose numbers pass Huntloop's own significance check. One reply no longer appears to change the rankings. Every number is labelled as an example. "Nothing goes out without you", "every reply" and "Soon" are replaced with exact statements. The use-case and comparison pages say that research and sending are not switched on yet. New questions answer how many companies to expect each week, what reply rate to expect and how soon learning shows. The full audit is in `audit/site-claims-2026-12-16.md`.

## [0.21.0] – 2026-12-15

### Added
- **Find local businesses at no cost.** Searches for a kind of business in a city, such as dentists in Austin, can now read open map data from the Overture Maps Foundation: no key, no credits. Only businesses with their own website are listed. Anything wider goes to the next provider, or Huntloop says what the search needs.
- **A low-cost mode for the whole product.** One switch runs the AI on smaller models, at about a cent to read a company, and has Huntloop read the website itself. An answer that fails its checks is tried once more on a stronger model.
- **Nightly encrypted backups you own.** For databases on a plan without backups: each copy is checked by opening it again before it is stored.

### Fixed
- **Spending limits count small AI calls.** A call costing less than half a cent was counted as free, so on small models a monthly limit would never have been reached.
- **Old cached pages are deleted.** Website text kept for a week's reuse stayed in the database for good. It now goes after two weeks.

## [0.20.0] – 2026-12-15

### Added
- **Choose how deep Huntloop looks.** Under Searches & sources: a sorted list with no AI, the best few read each day, or many more for a short list of large accounts. Huntloop suggests the cheapest one that can answer your customer profile, says why, and shows the cost and what your plan covers before anything is spent.
- **Every company sorted by fit, with no AI.** Matches now also lists the companies nobody has judged yet, ordered by what they do, where they are and how big they are, each with its reason. Select some to add to Opportunities or a campaign, have AI read up to 25 at a price you see first, or download the whole list.
- **Write one message for a whole campaign.** Each email step can now be your own words, with names and details filled in, and a different version for an industry. If a detail is missing, that message waits and says what it needs instead of going out with a gap. AI still writes a message for each company when you choose that.

### Changed
- **What Huntloop already has comes first.** Companies found or imported earlier are considered before a search pays for more, including for a new project. AI reads the best fits first, not the first ones listed.
- **A large import no longer sets off a large bill.** Imported companies join the same sorted list and the same daily limit, where each one used to be researched by AI.
- **A company added to a campaign gets one search for someone to write to** when nobody is on file, instead of stopping straight away.

### Fixed
- **Searches go past the first page.** A saved search read the same 25 companies every day. It now carries on where it stopped until it has read every match, then checks again weekly.
- **Scoring knows what is on file.** A company's listed industry, place and size now reach the verdict, marked as unverified. Before, it saw only the website address.
- **Setup reports what it found,** instead of saying every time that nothing was new, and no longer has the same companies read twice.

## [0.19.0] – 2026-12-15

### Added
- **Your week as one picture.** Home shows the loop as a track with six stops, from found to won, and what to do next in the middle. It replaces seven number cards.
- **Why now, at a glance.** An opportunity opens with a timeline of what changed and how long ago, beside each part of its score. A part nobody has measured is shown as not known yet, never as zero. The longer explanations fold to their first line.
- **See where deals pile up.** The pipeline board has a chart of every stage on top; pick a bar to bring that stage into view.
- **How much is established.** Intelligence shows facts, inferences and open questions to scale, for the workspace and for each company.
- **Empty screens show what is coming.** Most empty screens now sketch what will appear there.

### Changed
- **Performance reads as a funnel.** The period's counts are one shape, from found to won. It shows no percentages between steps, because the counts are events in the period rather than one group followed through it. The reply and meeting rates under it do follow one group.
- **Lists you can scan.** Opportunities and companies carry initials, and opportunities show a score ring, how fresh the reason is, and how much of the evidence is fact.
- **The home page shows more and says less.** What Huntloop does is six small pictures, who it connects is a diagram, memory is one lesson from your edit to the next draft, and the most asked questions carry a row of pictures.
- **Squarer corners.** The phone's dock, the header buttons and the score badge are rounded rectangles, and the score badge is light in the light theme.
- **More room on a phone.** The space at the sides is 12px, and the header, the page and the dock share the same edges.

### Fixed
- **The phone dock with reduced motion.** With reduced motion turned on, the tabs moved one place to the right and Menu fell off the bar.
- **Alignment on phones and tablets.** Headings, rows, buttons and filters line up from the narrowest phone to a tablet, upright or sideways.

## [0.18.0] – 2026-12-15

### Added
- **Connect your website, and Huntloop learns the business from it.** Each project now has one brief, under Learn, Business knowledge. Huntloop reads your website for what you sell, who for, how you charge, how you differ and what proves it, shows the source of each claim, and marks its own readings so you can check them. Then answer a few short questions about what the site doesn't say. Nothing counts until you save it.
- **Let your own AI assistant write the first draft.** Copy a request into Claude, ChatGPT or another assistant that knows your work, and paste back what it writes. Huntloop fills in the brief for you to check and save.
- **Matches: who to talk to next, and what each side gets.** A short list under Discover of companies nobody has contacted yet, ordered for the project you are in. Each one says why it fits, why now, who to write to, what they would get from talking to you, and whether it touches what you said is coming up.
- **How did the meeting go?** After a meeting should have taken place, Needs you asks once whether it happened and was worth it. Your answers move similar companies up or down in Matches, and the weekly learning run reads them.
- **Who buys it, questioned.** When a customer profile looks too broad or too early, Huntloop says why and what would sharpen it. It never stops you saving.

### Changed
- **Every match says what the other side gets.** Scoring and Exchange match reasons now name the benefit to the company, not only to you.

### Fixed
- **Background scoring knows your project.** Companies scored automatically are now judged on the project's own notes and on your value, audience, positioning and proof, as they already were when you asked for it yourself.

## [0.17.0] – 2026-12-10

### Added
- **Why this person, with the evidence.** When something on file names a decision maker, such as a press release that quotes them or a notice they signed, the opportunity now shows that claim beside them, marked as a fact or an inference, with its date and a link to its source. Only a full name counts: a surname alone, or two people with the same name, is never matched. When nothing on file names them, you see how they fit your profile, as before.

## [0.16.0] – 2026-12-10

### Added
- **Use Claude, ChatGPT or another assistant with your workspace.** Under Settings, Connected assistants, an owner or admin turns it on; each person then connects their own, and it sees only what they can see. It can read opportunities, companies, the evidence behind them and what needs you, and save drafts, notes and next steps. It never sends or approves a message, sees an email address or phone number, spends, deletes or changes a setting. You see what it asked for, and can disconnect it at any time. Off until you turn it on.
- **Six companies, six different reasons, on the home page.** The six dots the funnel ends on now open up: an acquisition, a funding round, an open tender, a new finance chief, a product launch and a system change. For each you read why this company, why now and why this person, three facts with their sources, the conclusion and which facts it rests on, what Huntloop could not find out, and the next step, which is sometimes to wait. Choose one with a click or the arrow keys.
- **A worked example on every "Who it's for" page.** Founder-led sales, outbound teams, agencies and account-based selling each show one company picked for that kind of seller, for a reason of its own: a partnership, a move upmarket, a new rule and public incidents.

### Changed
- **The home page stops leaning on job posts.** The hero plays four leads in turn instead of one, each with its own reason, message, reply and lesson, and the loop, the proof, the draft and the learning example each show a different kind of reason.

### Fixed
- **The home page on a phone.** The note on the proof card stays on the screen, the loop's company card shows its whole reason, the headings have room above their text, and the page no longer moves while the hero's message is being written.

## [0.15.3] – 2026-12-10

### Changed
- **A new home hero: one lead, start to finish.** Under "Know who needs you before you reach out", the market's news drifts past, one job post is caught, and it becomes a card: the fit counts up, the right person is checked, the first message writes itself and is approved. Then the reply comes back and the learning engine takes its lesson, which stays on screen long enough to read. It plays only while you can see it, and with reduced motion it shows the finished story.
- **Built to be trusted, on the home page.** After the draft waiting for you, two cards show what the rest of the page doesn't: Memory, where every note says whether you wrote it or Huntloop concluded it, and Learning, where a learned change is tested against a held-back group before you decide to keep it (one that does harm is undone by itself).
- **The proof card takes a fact away.** After reading the evidence, the pointer removes the second fact, and the guess says it now rests on only one, so you see what a claim still stands on.
- **How it works is its own section.** The loop, the hero until now, sits just under it with its own heading, and the header's How it works link goes there.
- **Easier to read on the home page.** The passing market news and the approved button in the hero have enough contrast in both themes.
- **A quieter top bar.** It now holds search, the AI Assistant, Create and the bell, which is always rightmost. On a desktop your avatar sits at the foot of the rail, where the side-panel button was, and its menu also has help, keyboard shortcuts, What's new and hiding or showing the side panel.
- **One curve for the frame.** The page, the side panel and the AI Assistant panel now round their corners like the rail beside them.
- **Home's cards open where you expect.** A Why now card opens its opportunity from anywhere on the card (the score and Evidence keep their own actions), and a What changed row opens its company from anywhere on the row.
- **The rail's highlight stays in its capsule.** Moving between the sections up top and Settings at the foot, the highlight no longer slides across the gap; it appears in the capsule you chose.
- **The home page lines up with its header.** Every section and the footer share the header's edges, the hero has the same space above and below, and the loop picture always spans the full width, drawing its stages wider on a short screen instead of shrinking.
- **The proof and approval cards show how they are used.** A pointer reads the evidence, opens a source and points at the guess; on the draft it checks the line taken from the evidence and approves it, and the button says Sent. Only on screen, and never with reduced motion.

## [0.15.2] – 2026-12-08

### Changed
- **The AI Assistant button is blue.** The button at the top right is solid Huntloop blue with white words, and its star slowly turns through a soft gradient (still with reduced motion).
- **The rail, the AI Assistant panel and the phone header follow the theme:** white in light mode, dark in dark mode, with the section you are in still its icon in Huntloop blue. With the side panel closed, no line is drawn beside the rail.
- **Home's Why now card has a thin blue outline,** so the card the screen is about stands out from the others.
- **Home's priority tiles wear their tone:** Hot, Warm and Watch tiles are tinted red, amber and teal when they have something in them; Ignore and empty tiles stay plain.

## [0.15.1] – 2026-12-08

### Changed
- **A new home page.** The hero shows how Huntloop works as one picture: the six stages, the learning engine under them, and the lines that carry what it learns back to Discover and Qualify, moving by itself, with the company it found called out above. Below it, one screen each: from a market of a thousand to the six with a reason, a why-now card with its sources, a draft that waits for you, everything Huntloop does in six groups, who it connects (and that consumer selling is not covered), questions, and a closing. Every company and number on it is an example, and it says so. Motion runs only on screen and never with reduced motion.
- **The home page's light mode** is a soft near-white with clearly edged cards, and the site is dark until a visitor picks light.

## [0.15.0] – 2026-12-08

### Added
- **A day and night button in the rail.** Under Settings, at the bottom of the desktop rail, one click switches between light and dark, and the choice is remembered like the one in the account menu.
- **Choose who can find you while setting up.** The second onboarding screen now has a "Who can find you" card: being found in member search, matchmaking, introduction requests and product news, each off until you turn it on, in the same words the permission history records. A second pass through onboarding starts from what you already chose, so it never quietly switches anything off. Sharing a work email still waits for a confirmed address, in Settings.
- **Find professionals.** Contacts → Find professionals searches the Huntloop members and companies who chose to be found, by name, job title or specialisation, and shows only the fields each chose to show. It says when someone shares a confirmed work email on request or is open to introductions. No address of a person is ever listed, and nothing any workspace imported appears.
- **Companies that ask for it have their site re-read weekly.** An admin who allows Huntloop to read the company website and turns on periodic updates gets a weekly re-read, which records only what changed. Withdrawing either stops it at the next run. Works when the shared company record is switched on (`HUNTLOOP_KN_INGEST`).
- **Home opens on what needs you, beside why.** The first thing under the title is two level cards: on the left, the four priority counts as tiles that open the filtered list, then the queue’s first items as rows; on the right, the why-now of the row you pick, who to reach, and its action. It replaces the narrow right-hand column, which only sat beside the page on wide screens.

### Changed
- **A reply confirms an address.** When someone answers an email, or their out-of-office does, the address it came from is marked verified in your workspace, which is stronger evidence than any verifier's check. A bounce on record is never lifted this way.
- **The import screen says that what you import stays in your workspace,** and is never shown to or shared with anyone else.
- **The desktop rail wears the side panel's dark colours.** Its two capsules stay dark in both themes, like the phone dock, now with the panel's dark surface, shadow and selected-row chip instead of smoked glass, so in dark mode the rail and the panel read as one piece. The section you are in is still its icon in Huntloop blue.
- **Statuses read at a glance, in one colour system.** Hot is red, Warm amber, Watch teal (it was blue, which also means “you can press this”), Ignore grey; positive and verified are green, inference violet. Every status is now a coloured dot and a word, never a filled pill, and blue is kept for things you can click.
- **What you can click looks clickable.** Rows in Companies, Opportunities and Contacts open from anywhere on the row and end in a chevron, links inside sentences are underlined, and Home has one blue button (Hunt now), always labelled, with the others in grey.
- **The page, its cards and the items in them are clearly separate layers** in both themes; in light mode the main panel no longer blends into the background.
- **Every page starts at the same left edge.** Settings and other reading-width pages used to centre their column, so the heading jumped when you moved between sections.
- **Bigger targets.** Checkboxes are the full 20px box everywhere, the phone dock’s tabs are 44px tall, and the priority word in a row has a 24px target.
- **Scores read the same everywhere.** A score ring turns green at 70, like every other score, and the sample scores on the homepage use their score colour instead of link blue.

### Fixed
- **Your data & visibility and Projects are headed with their own names.** Both settings pages were headed "General", with the workspace page's description.
- **What’s new can be scrolled with the keyboard,** and the companion’s tip closes as soon as you scroll instead of sitting over the page.
- **“Working in it” on Projects is plain text,** not link blue.

## [0.14.0] – 2026-12-08

### Added
- **Decide, purpose by purpose, what Huntloop may share about you.** Settings → Your data & visibility shows what others would see of you and lists 15 separate permissions, each with its own on/off switch, scope (only you, people you work with, the whole network) and fields. They cover being findable, sharing a work email or business phone on request, matchmaking, introductions, contributing to the shared record, and the company-level equivalents for admins. Every change is recorded in a history you can read, takes effect at once, and withdrawing email sharing also removes the copies already given out. The page also lets you download all of your data. Needs database update 0105.
- **Add your addresses and prove they are yours.** Each address is classed as work, business-designated, personal, company, or the phone equivalents. Personal ones are never shared, and a Gmail address cannot pass as a work address. The address you sign in with counts as confirmed; any other is confirmed by a six-digit code that the engine emails (a session never sees it). Removing an address can also block it from ever surfacing again. Phones cannot be confirmed yet.
- **Reveal work email on a person's page.** Huntloop tries your workspace's records first, then a Huntloop member who has chosen to share their confirmed address with you, and otherwise queues a lookup: the company's own website (off for now), then your data provider, then verification. Each address shows where it came from, with the page it was published on or the provider that returned it. The company's role addresses are offered as alternatives. People who came from an Exchange introduction cannot be revealed, and there is a limit of 200 a day per person.

### Changed
- **The matchmaking switch on your profile is now one of these permissions,** recorded with its history. It reads and writes the same way as before.
- **Data bought from a provider stays in the workspace that paid for it.** Every provider's terms are marked as not yet reviewed, so nothing licensed is copied to another workspace or to the shared record.

## [0.13.0] – 2026-12-08

### Added
- **Keep hand-picked lists of people.** Contacts → Saved lists now makes lists of people, shared with the workspace ("Speakers at SaaStr"). Each list has its own page with everyone on it and a way to take someone off; a person's page shows the lists they are on and adds them to another. Deleting a list is its owner's or an admin's, and leaves the people untouched. Built on the lists tables that update 0086 already put in place; saved filters stay where they were, on Opportunities and Companies.
- **Write instructions the assistant follows in every answer.** Learn → AI Assistant → Preferences & instructions now has a box for your own standing instructions ("Answer in bullet points"), private to you, and, for admins, one for the whole workspace. The assistant reads yours first, then the workspace's, then what it has learned about you. The page used to say this would arrive with a database update; that update (0087) was already applied.
- **A company can remove itself from Huntloop's shared company record, without an account.** At `/remove` the owner types the domain, publishes a short token as a DNS TXT record or as a file on the site, and presses one button. Huntloop checks the proof and then hides the company, drops it from search, retires its addresses and refuses to read the domain again, keeping only a one-way hash of it. Records a customer made in their own workspace are untouched. The privacy page links to it. Needs `HUNTLOOP_REMOVAL_SECRET` (or falls back to the service-role key). (KN-10)

### Changed
- **On a phone, editing a draft in the Inbox takes the whole screen.** The subject and body get the room, and Save and Save and approve sit on a bar that rides on top of the keyboard, so finishing an edit and sending it no longer means scrolling past it. Cancel or Escape puts you back on the draft. Wider screens still edit in place.
- **Drafted emails sound like the person they go out as.** The sender's job title and seniority from their profile now set the register: a VP or founder writes as a peer about outcomes, a manager practically, and an individual contributor offers to bring in a colleague rather than speaking for leadership. The workspace voice and anything a person wrote in Memory still win where they disagree, and nothing changes when no sender is known.
- **The phone dock, the desktop rail and the phone header share one dark smoked glass, in both themes.** The dock is a capsule of four icon tabs with the round action key beside it. The phone header is two floating capsules: the workspace on Home, the section's name elsewhere (the page's title once its heading scrolls away), and search with the bell. The section you are in shows as its icon in Huntloop blue; the marker on the rail's edge is gone, and so is the line beside the rail.
- **One set of corner radii, built so nested shapes run parallel.** Controls 10, menus and wells 14, cards 20, modals 28 and sheets 24 (a step tighter on phones), each the one inside it plus the space between. Menus, segmented controls, sheets and the rail now nest cleanly, small rows and callouts no longer bulge, and modals, sheets and menus separate their parts with space instead of lines.
- **Scrollbars stay out of sight until you need them.** A slim, round-ended thumb with no arrow buttons, shown while the pointer is over a box or focus is in it. Tables and wide content scroll only sideways, so a short table no longer grows a bar.
- **Every card, menu and modal has one thin edge.** A card drew its border and, just outside it, a second 1px ring in its shadow, plus a lighter line along its top, so some edges looked twice as thick as others (more so at 125% display scaling). The border is now the only line; shadows give depth and nothing else.
- **The phone dock is slimmer and runs 12px from the screen's edges,** like the header's capsules above it.
- **The notifications sheet on a phone is readable again.** The header's styling for its bell reached every button and link inside the sheet the bell opens, squeezing each into a small circle; it now styles the bell alone.
- **Menus open in the right place from anywhere.** The workspace switcher's menu opened as a cut-off strip under the phone header, because the header's glass captured it. Menus now render at the top of the app, so no container can move, clip or hide them, and the phone sheet sits above the dock. A menu's heading no longer has a line under it.
- **The phone header floats.** Its two capsules sit over the page like the dock, with no band behind them, and the page scrolls underneath.
- **New button system across the app.** Buttons are flat, and the fill sets the rank: solid blue for the one action a view is for, blue tint for other forward actions, grey for tools like Filters, Export, Refresh, Edit and Not a fit, and no fill for tertiary actions like Cancel and Log touch. Gone are the glow, the outline, the drop shadow and the full-width bars on cards and phone headers. Sizes are 28, 32 and 40px with radii to match (32, 36 and 44px on a phone), and every button takes a 44px touch target on a phone without drawing bigger. New states: loading (spinner, keeps its width), selected (blue tint) and an open menu trigger that stays pressed. New grouped and split buttons. The marketing site keeps its own buttons. See docs/product/button-system.md.
- **What you sell and Who buys it are in Settings, under "Your market" with Scoring.** They set every score but lived under Learn → Business knowledge with no row of their own. Settings is now grouped Workspace, Your market, Outbound, Data and Admin, in the sidebar and on its overview, and the overview lists Projects too. Business knowledge still links to both.
- **The phone header's controls are full-size and its section name does something.** Search and the bell are 44px touch targets (they were 36px), and tapping the section's name scrolls the page back to the top.
- **No focus ring is left behind after a tap.** Closing a sheet returned focus to the button that opened it and the browser drew a ring on it; rings now show only after you use the keyboard, and text fields always keep theirs.
- **The phone Menu sheet no longer repeats itself.** "Workspace settings" and "Integrations" rows duplicated the Settings tile above them.
- **Home's "Needs you" cards line up with the main column.** Its heading sits above the column, so the first cards' top edges match.

### Fixed
- **A button that is saving keeps its name for screen readers.** While a button without an icon worked, its label was hidden to keep the width, and that also hid it from assistive technology, so it announced as an unnamed button until it finished.

## [0.12.0] – 2026-12-07

### Added
- **Exchange matching skips the model when it has nothing to judge.** When a request has no must-haves, or no candidate supplier has published evidence, the requirement score is unknown whatever a model says, so matching now uses its measured reasons (place, budget, quantity, availability, trust) and makes no model call. The job reports `explained: not_needed`. (AI-3)
- **Analytics shows how often the cheaper model routes fall back to Opus.** Once economy routes are switched on (`HUNTLOOP_AI_ROUTES`), the 30-day panel adds "Escalated to Opus": the share of runs on a task's cheaper route that failed the task's own checks and were re-run on Opus. Above 5% it is flagged, because the cost model assumes a low rate. (P1-2)
- **Qualification can read the site Huntloop already has instead of paying the model to fetch it.** With `HUNTLOOP_RESEARCH_READS_SITE=on` (the switch research already uses), scoring hands the model up to six pages of the company's site from Huntloop's own reader and its seven-day cache. The model's own fetching drops to two pages, and a fact may cite a supplied page only if its quote is on that page. Off by default; with it off, or when the site cannot be read, nothing changes. (AI-5, plan P1-4)
- **A reply from anyone at a company stops every sequence into that company.** Before, a reply stopped only the sequence to the person who replied; a colleague at the same company could keep receiving cold steps from another campaign. Now a sequence stops when another opportunity at the company has replied, booked a meeting, reached proposal or been won. A lost opportunity elsewhere does not stop it. (OS-2)
- **Unreviewed messages are held for a person when they use a banned phrase or run past 250 words.** The send gate applies the same banned-phrase list the drafting task uses, to the subject as well as the body, so a person's edit, a template or an older draft cannot send "just following up" without review. The inbox shows the same warnings. (OS-1)
- **The shared company record reads a site once, and again only when it changes.** Profiling a company now hands the pages it already read to the shared record instead of fetching them a second time. A later read asks the homepage with its last ETag and date, and a page whose parts the parsers read (structured data, meta, footer, email links) are unchanged is not parsed again: the facts already held are re-dated. The record also keeps what a company prints about itself: UK company and VAT numbers, EU VAT, Indian CIN and GSTIN, LEI (check digits verified), its role addresses such as sales@ or support@ at its own domain (never a person's), its contact form, and whether the site is live, parked or redirects elsewhere. No model and no paid provider. Migration 0104 adds this; it is not applied yet and the record stays off until `HUNTLOOP_KN_INGEST=on`. (KN-1, KN-2, KN-3)
- **Onboarding asks for a job title, any job title, not one of seven sales roles.** Type a title or pick one of about 140 common ones from search, across sales, marketing, partnerships, procurement, supply chain, recruiting, engineering, finance, legal, investing and more. Department, seniority and what Home leads with are filled in from the title by rules (no AI call) and can be changed. Home gains four layouts: recruiting, partnerships, procurement and operations. Nothing you choose limits which parts of Huntloop you can open. The company review screen adds industry, business type and size, guessed from your site's findings where they say enough, for you to confirm. Settings → You adds employment type, up to eight specialisations, and an off-by-default choice to let your title, department and seniority (never your name or email) improve matching across Huntloop. Migration 0102 adds the columns; until it is applied, sign-up works as before without saving the title. See `docs/product/professional-profile.md`.
- **AI spend shows which feature spent it, and what data providers cost.** Settings → AI spend groups the last 30 days of model spend by feature (onboarding, discovery, qualification, timing, outreach, replies, assistant, competitors, Exchange, learning) and adds the data-provider credits used in the same window, priced at list-price estimates and labelled as estimates. No migration: the feature comes from each run's task, and the prices are in `apps/web/lib/spend-attribution.ts`. (P1-6)

### Changed
- **"Why now", source suggestions and the Exchange request reader no longer call a model.** "Why now" is worked out from the evidence on file: a change that names one of your buying triggers, or a change word such as raised, hired or launched, dated within 120 days. Unknowns never count, and a poor-fit verdict has no timing. Source suggestions come from a catalog of 32 public feeds, each checked to return a feed, matched to the words in your ICP and citing the part they come from. Requests typed into the Exchange are sorted into buy, sell or partner, and into a listed category, by a parser. All three are free, give the same answer for the same input, and work on a deployment with no AI key, where "why now" can now be saved. `HUNTLOOP_WHY_NOW_MODEL`, `HUNTLOOP_SOURCES_MODEL` and `HUNTLOOP_INTAKE_MODEL` set to `on` bring back the model versions for a comparison. (P1-3)
- **Opening the profile step no longer runs a model.** It used to draft your ideal customer profile with Opus the moment the page opened. It now opens on the form, and "Draft it from my website" drafts it on request. Signing up makes at most one model call: reading your website, and only when you tick "Read my website to fill in my profile" under it. The company step can be skipped ("Skip, I'll describe it myself"), and Home says the site was not read, as you chose, instead of reporting a failed read. (P1-7)

### UI and UX
- **Text fields look like text fields in the light theme.** Every input, search box and composer was a pressed-in grey a step darker than its card, which read as disabled. They are now white, like the chips beside them. The dark theme is unchanged.

### Security
- **The activity log takes only real entries, and administrative ones only from an admin.** Migration 0101 checks every entry a session writes against the actions the app records, and refuses admin actions (member removed, data exported, integration connected and the like) from anyone below admin. A member could otherwise plant a misleading entry through the API. (DB-006)

### Engineering
- **The Knowledge Network's shared record exists, locked down, with its first reader.** Migration 0103 adds the shared tables for public company facts, with typed and registered attributes, quoted facts, removal tombstones stored as hashes, coalesced and leased ingest jobs, and a capped search function. No workspace session can read or write them directly. With `HUNTLOOP_KN_INGEST=on`, profiling a company also queues its domain, and `kn_ingest` reads the homepage's structured data and `security.txt` (robots.txt first, no model, no paid provider) into the shared record. A new audit check, KN-WRITERS, keeps every other part of the code from writing to it. See `docs/developer/knowledge-network.md`. (P2-1, P2-3, P2-4, P2-6, P3-2, P3-5 first cut)
- **Five Opus tasks can move to Sonnet with one switch, and come back to Opus by themselves when an answer fails.** `HUNTLOOP_AI_ROUTES=economy` (or `economy:<task>,…`) runs qualification, message drafting, ICP and scoring-rule drafts and the agent on Sonnet. An answer that fails the task's own checks is retried once on Opus; both runs are recorded, so the cost of escalating shows on AI spend. A caller can ask for Opus directly. Off by default: the qualify eval decides. (P1-2)
- **An evaluation for which model should qualify leads** (`packages/ai/evals/qualify-opportunity`). 24 reviewed cases run through the real qualification task. Each is graded on the priority band, unknowns kept unknown, clean citations and, for a cheaper model, agreement with the frozen verdict of the current Opus route. Its self-test runs in `npm test` with no API call; `npm run eval:qualify -- --live` measures it once a key exists.
- **Background feed reading can go through the Batch API at half price** (`HUNTLOOP_AI_BATCH=on`, off by default). A scan submits up to 25 new documents as one batch and finishes; `collect_signal_batch` checks back (5, 10, 20, 40 minutes, then hourly, giving up after 26 hours), reads each result with the extractor's own checks, and records it exactly as a direct scan would. Each run is recorded before submission, its spend is held and then settled at half price, and a batch that never ends leaves no run marked started. The streaming client and the batch share one request builder. Checked against a stand-in API (15 checks); not yet run live. (P1-5)

## [0.11.3] – 2026-12-07

### UI and UX
- **Seven screens fixed for accessibility, found by checking them for the first time.** Inline links on Assistant context, Assistant settings, Usage and Memory settings are underlined, not only coloured, and the brand-blue text on Memory settings and Projects meets contrast in both themes. (TEST-101, TEST-102)

### Engineering
- **Every workspace screen is smoke-tested and accessibility-checked, in both themes.** The route list is read from the page files, so a new screen can't be left out. A dynamic route needs a demo fixture or a written reason. Fourteen screens added since the lists were written are now covered, and dark-theme contrast runs on every screen, not two. (TEST-101, TEST-102)
- **Each exported server action must reach a membership check, or say why it is public.** The site audit used to pass a whole file when one function in it validated. The new check also confirms that every helper it trusts contains a guard. (TEST-105)

## [0.11.2] – 2026-12-07

### Security
- **The Exchange is switched off in the database, not only on screen.** Migration 0100 adds `exchange_policy.enabled`, off by default. While it is off, every Exchange function a person calls refuses and sessions cannot write any Exchange table, so a member's own token can no longer post needs or request introductions behind the hidden screens. To turn the Exchange on, set `HUNTLOOP_EXCHANGE=on` and the database switch. (SEC-006)
- **Seeing co-workers, quotas and seats, and spending rate limits, now need the second sign-in step,** for people who have an authenticator. These were the five checks migration 0088 did not reach. (SEC-007)
- **A HubSpot company and contact with the same id no longer overwrite each other's link.** External ids are unique per object type. (CRM-105)

## [0.11.1] – 2026-12-07

### Changed
- **Competitor research, onboarding research and the public research page can read the site the same way company research does.** With `HUNTLOOP_RESEARCH_READS_SITE=1`, Huntloop reads the site itself (robots.txt, pacing, the 7-day cache) and hands the model the pages, and the model fetches at most two more. The public page never renders pages in a browser, because there is no workspace to bill. Still off by default until the comparison run.

## [0.11.0] – 2026-12-07

### Removed
- **Dead code.** Three project helpers nothing called, and `scripts/check-queries.mjs`, whose copied queries had drifted from the real ones; the live browser suite covers what it did. The browser suite also no longer reuses whatever server is on its port unless `PW_REUSE_SERVER=1` asks. (MAP-003, DEBT-101, TEST-106)

### UI and UX
- **Small icon buttons are easy to hit on a phone.** The dialog's close button and the top bar's icon buttons now have a 44px touch target; they look the same. The dialog uses the shared icon button. (UX-104, DEBT-102)

### Security
- **The health check no longer tells strangers what is missing.** `/api/health` answers anyone with only whether the deployment is healthy, its version and commit. The full report (which integrations and secrets are set) needs the cron secret; the production smoke check sends it. (PROD-007)
- **Session cookies are Secure on an HTTPS site,** so a session is never sent over plain HTTP. The unused browser-side database client is gone from the package. (SEC-008)
- **The credential encryption key can be rotated without anyone reconnecting.** Set the new key, move the old one to `MAILBOX_ENCRYPTION_KEY_PREVIOUS`, and each mailbox and HubSpot token is sealed again under the new key the next time a job reads it. (OUT-003)

### Documentation
- **The docs say what the code does.** The data model names the right writers for people and triggers; the vision page no longer says freshness decays on its own; the spec says migrations are applied by CI; the status page, the tick and Inngest routes and the heartbeat guide describe the real driver and capacity; `.env.example` lists the legacy names, the GitHub settings and script-only variables; the tenancy guide has a Projects section stating what members-only hides. Two new site-audit checks keep the data-model writers and the status page's version honest. (MAP-001, DB-005, PROD-006, PROD-008)

## [0.10.0] – 2026-12-07

### Added
- **Production is checked after every deploy and every hour.** A new workflow asks whether the home page and sign-in answer and whether the health check says the deployment is healthy, and names what is wrong when it is not. It is red today: production has no CRON_SECRET or encryption key, so the engine has never run. (TEST-103)
- **CI drives the engine the way production does.** A new live test follows one prospect through the real tick: the engine drafts the email, waits for approval, sends it once through a simulated Gmail, keeps the sequence waiting for its next step, and stops it when the reply comes in. (TEST-104)

### Fixed
- **A HubSpot push can't make a second deal for one opportunity.** If HubSpot made the deal but the reply was lost, or Huntloop failed to record it, the retry now finds the deal by the Huntloop link it carries and updates it. (CRM-101)
- **New HubSpot deals go into your default pipeline's first stage.** A portal that requires a stage would have refused every push. This has still not been tried against a real HubSpot portal. (CRM-102)
- **Connecting HubSpot checks the token can actually push.** A token that could read but not write used to show as connected, then fail later as "rejected the token". Connecting now names any missing scope, and a missing scope later says so instead of blaming the token. (CRM-103)
- **Won and lost deals in HubSpot come back on their own.** Once a day Huntloop reads the stage of every deal it pushed and records it on the opportunity. Before, a stage came back only when someone pushed again. This only reads from HubSpot. (CRM-104)
- **Reconnecting HubSpot can't keep links into the wrong portal.** Connecting is refused if HubSpot won't say which portal the token belongs to. The saved HubSpot links are cleared unless the old portal is known to be the same one. (CRM-105, part)
- **The inbox opens again on the test backend, and no longer relies on a database feature that may be switched off.** The conversation list counted each thread's messages with a PostgREST aggregate that the live test suite's backend refused, so the inbox failed there and CI was red. The counts now come from one plain read. (PERF-105 follow-up)
- **People who bounced, opted out or are on your do-not-contact list are no longer pushed to HubSpot.** The deal and company still are. The DPA, the ROPA and the data-requests runbook now say that erasing someone in Huntloop doesn't erase them in a CRM you connected. (CRM-106)

## [0.9.1] – 2026-12-07

### Changed
- **Lists and tables have no divider lines.** Rows across the app (contacts, activity, mailboxes, sending, projects, the Exchange, memory, performance, settings, the shared table and list components) are now set apart by spacing and a hover or selected tone instead of a rule under every row. On a phone, table rows sit as separate rows with a small gap. A table keeps the one rule under its header. The design-system guide states the rule, and a new site-audit check (DS-09) keeps divider lines from coming back. (UX-101)

- **A score says whose judgement it is, and when.** The score's panel now ends with "Scored by Huntloop's model · 12 Aug 2026", or "…then your rules" when your scoring rules changed it, on the opportunity page, the list and the dashboard. A months-old score no longer reads as current. (TRUST-001)
- **"What they do" says where it came from.** When research wrote a company's description, the opportunity page shows it with its kind (an inference is labelled as one) and links the page it was read from. Research now fills the description only from a fact read on the company's own site; anything else stays in the evidence list. (TRUST-002, AI-109)
- **Triggers say what happened and who reported it.** The opportunity header and the Recent triggers card show the trigger's type ("Funding · 3 days ago") and the site that reported it, and a trigger that is not a stated fact is labelled. Scans now make a trigger only from an event the source states, not one the model inferred. (TRUST-003)

- **Hot opportunities cool off when their trigger gets old.** A verdict scored hot on a recent trigger stayed hot for ever. Every hour the engine now turns a hot opportunity warm once its newest trigger is past the 90-day window (or no trigger is left), and its priority reason says why. A priority you set yourself is never changed, and nothing calls the model. The vision and data-model docs now describe this as it works. (FLOW-002)

- **Each person has a page.** A name in People now opens that person: every address with whether it was checked and whether outreach will use it (and why not, for a bounce, an opt-out or a blocked domain), their LinkedIn, the history of every touch with them, and the opportunities at their company. A contact used to lead only to their company. (UX-102)
- **Faster pages.** Every page in the app asked the auth server who you are about six times and ran the full Needs-you queue, with the context of up to 150 opportunities, just to show the sidebar count. The shell now asks once per page, counts the queue without the context, and reads the onboarding state once instead of three times (PERF-101). The opportunity page starts its nudge and timeline alongside the opportunity rather than after it (PERF-102). The opportunity list and the dashboard ask for each opportunity's latest score and newest trigger only, instead of every rescoring and every trigger (PERF-103). The inbox lists each conversation's latest three messages, with "Show earlier messages" to load the rest (PERF-105).

- **Database tests meet the database as Supabase builds it.** The test databases now create Supabase's roles and default privileges before the migrations run, so every migration's revoke is tested against the grants it meets in production rather than skipped. A new check pins the 56 reviewed functions that the public role may call with elevated rights; a new one fails until it is revoked or reviewed. (DB-002)
- **Memory settings, projects and product profiles have database tests.** New blocks cover who may read and write the workspace memory limit and each person's own choice (0089); the default project, how a row finds its project, the cross-workspace guard and deleting a project (0090); and the product profile limits (0091). The site audit now fails if a migration from 0088 on has no database test. (DB-003)

### Fixed
- **An emailed sign-in link says which account it signed you into.** Someone could send you a sign-in link for their own account, and one click on the real site put you in their workspace. After a link is used, a page now says "You're signed in as …", says when it replaced the account the browser was in before, and offers "Not me, sign out" before anything else. The link's own page warns when the browser is already signed in. Confirming a new address goes straight on. (SEC-004)
- **Evidence marks on the opportunity list are complete.** The list read evidence in batches that the database caps at 1000 rows without saying so, so a workspace with many claims per opportunity showed fewer fact, inference and unknown marks than it had. The batches are now read page by page until the end, and run together rather than one after another. (PERF-104)
- **Contacts search finds a full name.** Searching "Jane Smith" found nobody, because the whole phrase had to match the first name, the last name or the title on its own. Each word is now matched separately and every word must match, so a full name works, and so does a name with a title ("Smith CTO"). (UX-103)

## [0.9.0] – 2026-12-07

### Added
- **Pages built in the browser can be read.** When a source, a company page or a pasted link turns out to be a JavaScript app that sends no text, Huntloop can render it through a page-rendering service (Firecrawl) and read the result. It is off until the service is configured, uses one rendered-page credit per page, counts against the plan's own rendered-page allowance (migration 0097), and is reused for a day. It never reads pages behind a login and never gets around a site that refuses automated reading: a page the service fetched through an anti-blocking proxy is thrown away.
- **Sources say when a page needs a browser.** A source whose page is built in the browser shows that it is rendered on each scan, or why it was not, with a switch to stop or allow rendering for that source. The ops screen lists pages that need a browser and pages closed by robots.txt.
- **Company research can read the site first.** With `HUNTLOOP_RESEARCH_READS_SITE=1`, research is given the pages Huntloop has already read from a company's site (honouring robots.txt and the weekly cache) and the model fetches at most two more pages itself. It is off by default; `npm run compare-research` runs a list of companies both ways and compares cost and grounded facts before it is turned on.
- **Discovery can search the web in plain language.** With a web-search service configured (Exa), each new discovery run also asks one plain-language question built from the search ("cold chain software companies in Germany with 11 to 200 employees") and adds the companies it finds as candidates. They pass the same exclusions and duplicate checks, nothing is claimed about them until their own site has been read, and each search counts against the plan's new web-search allowance (migration 0097). Never people search.
- **Careers pages are suggested as sources.** When a company's careers page links to none of the job boards Huntloop reads, the page is added to Sources as a suggestion. Nothing is read from it until you accept it, and a suggestion you remove is not made again.

### Fixed
- **Model spend has a monthly ceiling in money.** Until now the AI allowance counted runs, so an expensive run counted the same as a cheap one, a billed run that failed was not counted, and parallel runs could all pass the same check. Each call now holds an estimate before it runs, under a lock, and is settled at its real cost afterwards, failed-but-billed calls included. The starting ceilings are $5 a month on Free, $40 on Growth and $120 on Scale, which an operator can change (migration 0098). (AI-105)
- **Every company gets the duplicate check.** Finding likely duplicates ran only for companies found by discovery. Companies from scans, CSV imports, Analyze, competitor prospecting and Exchange introductions now get it too, and so do companies that existed before, a few at a time (migration 0099). (FLOW-003)
- **Exporting a project needs an admin.** Any member, viewers included, could download a whole project, while exporting the workspace was already admin-only. The export button now shows for admins only. (SEC-003)
- **AI memory limits fail closed.** When a workspace's memory setting could not be read, every task got full workspace memory. It now gets none until the setting can be read. (SEC-005)
- **An odd answer from Apollo is not read as "nothing found".** People search, job postings and company enrichment now refuse a response they do not recognise instead of caching it for days as "nobody works there", "not hiring" or "no such company", as company search and person match already did. (PROV-101)
- **Cached enrichments no longer use up the allowance.** A contact lookup answered from the cache cost nothing and is no longer counted against the plan's enrichment allowance. (PROV-104)
- **The performance narrative and competitor summary stop failing.** Both gave the model 900 tokens, which its thinking can use up before it writes anything, so they failed now and then and were billed anyway. They now have 4,000, and a test keeps every task above a floor. (AI-107)
- **An edited migration is refused, not skipped.** The migration ledger now keeps each applied file's checksum, so a migration changed after it reached production stops the deploy with the file named, instead of reporting "up to date" while the database drifts from the code. Existing rows adopt their checksum on the next run. (DB-004)
- **The share image no longer uses the deprecated Edge runtime**, and an audit check keeps it that way. (PROD-011)
- **Apollo's signals key status is recorded.** The provider settings table did not accept the signals capability, so its credential check was never saved (migration 0097).
- **AI page reading is eligible for zero data retention.** The research tool that reads company pages is now limited to direct model calls.

## [0.8.0] – 2026-12-07

### Added
- **Reading the web politely.** Huntloop now asks a site's robots.txt before reading any page (sources, pasted links, company sites) and does not read a path the site closes to crawlers; the source shows the site's reason. Requests to one site go one at a time, at least a second apart, or slower if the site asks.
- **PDFs as sources and pasted links.** A source or a pasted link that serves a PDF (up to 10 MB) is now read instead of refused, through the same bounded reader Memory uploads use.
- **Company profiles read more of the site.** The free site check now looks at a company's pricing and contact or demo pages as well as its homepage, and each fact cites the page it was found on.
- **A company's site is read at most once a week.** Pages read from a company's website are kept for 7 days and reused, then removed (migration 0095).

### Fixed
- **Facts are checked against what was read.** A research or qualification "fact" now has to cite a page the model actually fetched, and a qualification fact's quote has to appear on that page. One that does not is kept as a low-confidence inference instead of being shown and emailed as fact. A fact on a company subdomain no longer fails the whole run. (AI-104, AI-108)
- **AI requests stay inside their time limit.** A research or qualification run started from a screen now has one deadline for all its steps, instead of a fresh one per step. Schemas are adapted to what the API accepts before sending; each task still checks its own limits. (AI-101, AI-102)
- **Only replies are read by the AI.** Mail in a connected inbox that is not on a thread Huntloop started is stored and shown, but no longer sent to the model to classify. (AI-103)
- **"Reach out now" only for a recent trigger.** The recommended action calls a trigger recent only inside 90 days, the same window the Stale view uses, and "Based on" shows its age. "Decision maker identified" now needs someone flagged as one, or ranked as a strong fit. The demo reads every age from its own date, and a trigger like "$12M Series A" keeps its capitals in Needs you. (FLOW-001, MAP-002, FLOW-004, UX-105)
- **Fewer full re-qualifications.** A scoring-rule change re-applies the rules to the last verdict without a model call where that verdict's priority is known. New evidence re-qualifies a company at most once a day; anything that arrives meanwhile joins that one run. (AI-106)
- **Cost records.** Sonnet cache reads are priced at $0.10 per million tokens, and a run answered by a fallback model records that model. (AI-112)
- **Docs and help.** The compliance doc now says where each send check runs. (OUT-002)
- **The per-company contact cap is enforced.** A message to a new person at a company where the workspace has already written to its limit of other people in the last 30 days (3 by default) now waits instead of sending. Somebody already written to stays reachable. Until now the limit was stored and advertised but never checked (migration 0096). (OUT-001)
- **Rule changes never re-run the AI.** A score now keeps the model's own priority, so changing a scoring rule re-applies the rules to every stored verdict without a model call (migration 0096). (AI-106)

## [0.7.10] – 2026-12-07

### Fixed
- **Releases.** Database migrations now run only after CI passes on the same commit. Until now they ran on any push that touched a migration, alongside CI rather than after it. (PROD-001)
- **Projects.** Creating a project works again: it failed for everyone with a permission error. Whoever creates a members-only project can always see it. A members-only project's emails, threads, activities, enrollments, scores, AI memories and AI run logs are now hidden from workspace members outside the project, as its opportunities and campaigns already were. Nobody outside the project can add to them either (migration 0094). (DB-001, SEC-001)
- **Local development.** The engine routes refuse to run, and the health check and `db:doctor` warn, when a local process points at the production database. Set `HUNTLOOP_I_KNOW_THIS_IS_PRODUCTION=1` to run against it on purpose. (PROD-010)

## [0.7.9] – 2026-12-06

### Fixed
- **Home.** In the tour, the opened score no longer covers the curved outline beside the tabs, and the outline no longer ends up smaller than the window (which cut off the scores). The divider lines under the header and above the draft's footer are gone. On short screens, the Why Huntloop box now holds its list and example instead of letting them spill out.
- **Home.** In the list of companies being read, the halo around a lit company's dot is no longer cut off on one side, and the lines under the header and between rows are gone.
- **Erasure.** Erasing a contact now also removes an earlier unsubscribe, bounce or complaint record that still held their address in plain text. The person stays blocked from all sending through the hashed record (migration 0093). (ML-61)

## [0.7.8] – 2026-12-06

### Fixed
- **Engine.** A job whose result could not be written to the database no longer fails the whole runner tick: the other jobs still run, the tick still reports, and the job is picked up again by a later tick. (ML-63)
- **Team.** At the plan's seat limit, inviting an address that already has a pending invitation (to change its role or send a fresh link) is no longer refused: it replaces that invitation and takes no new seat. (ML-62)
- **Connecting a different HubSpot account after disconnecting starts clean.**
  The links to the old account's records were kept, so the next sync would have
  tried to update records the new account does not have. They are now cleared,
  as they already were when switching accounts without disconnecting.
- **Removing a member hands their open work back.** Their open opportunities and
  conversations stayed assigned to someone who could no longer sign in. They are
  now unassigned, the message says how many, and won or lost deals keep their
  owner.
- **The home tour fits, reads cleaner and is clearer in light mode.** On a short
  screen the opened score was cut off at the bottom; the window now keeps the
  room it needs. The lines between rows and panes are gone, the score opens as a
  raised card that is white in light mode, and count badges are round across
  the app.

## [0.7.7] – 2026-12-06

### Fixed
- **Performance no longer counts removed deals.** With "Everyone" selected, a
  deal you had removed kept its win, meeting or loss in the funnel and the loss
  reasons. Now both views count only the deals that are still there.
- **A merged demand theme stays merged.** Changing its status from a page
  opened before the merge brought it back empty, and "shipped" promised deals
  that were no longer in it. That is refused now, and so are merging a theme
  that was already merged and renaming one that is gone.
- **A competitor removed in another tab stays removed once.** Removing it again
  moved its removal date and logged it twice, and Dismiss or Save on it said
  done. Each now says it is no longer on your list.
- **The home tour highlights what the cursor reaches, when it gets there.**
  The row, the score fact, the draft and Approve used to light up as the
  cursor set off towards them. Now each lights up once the cursor arrives, and
  the press waits for it too.

## [0.7.6] – 2026-12-06

### Fixed
- **Analytics no longer calls a run in progress "No outcome".** The AI spend
  card counted every model run still marked as started, including ones a few
  seconds old that were about to finish, as billed and never reported back.
  It now counts a run only once it is older than any request can last (15
  minutes).
- **Withdrawn mail no longer offers "Try again".** Mail held back because its
  sequence stopped, its campaign was removed or its deal closed showed a Try
  again button that said it would be sent on the next run; the send step then
  withdrew it again. The button is gone for that mail, and the action refuses
  it with the reason.

## [0.7.5] – 2026-12-06

### Fixed
- **Removing a campaign ends its sequences.** Its enrollments stayed active
  until each one's next step fell due, sometimes a week later. Until then the
  pipeline still showed the sequence, the deal counted as in a sequence (so no
  quiet-deal nudge), and queued mail read "Waiting to send" in the inbox. They
  now stop at once, queued mail says why it was not sent, and the removal is
  in the activity log.

## [0.7.4] – 2026-12-06

### Fixed
- **A project's pipeline shows that project's deals.** Inside a project, the
  Pipeline board and table and Team → Assignments listed every project's
  opportunities, while each card's value and last touch came only from the
  current project. Both now follow the project switcher, as Opportunities
  already did.

## [0.7.3] – 2026-12-06

### Fixed
- **The landing page's list meets contrast in the light theme.** The counts
  and the note beside "the search" list were faint grey on the grey band
  (3.77:1), and the blue figures beside the kept companies were the graphics
  blue (3.48:1); both are now above WCAG's 4.5:1. The contrast test now reads
  the page with motion reduced and transitions off, which is what found them.
- **Only a qualifying verdict moves a deal to Qualified.** Scoring moved
  every company it read into the pipeline's Qualified stage, including ones
  read as "ignore" or vetoed by your own rule. Now only hot and warm do, as
  the reports already count them; the rest stay in Discovered.

## [0.7.2] – 2026-12-06

### Fixed
- **Problems on file are listed once, with their source.** Researching a
  company again added every problem it found a second time, and no problem
  carried the page it came from, though the card promises one. Each problem
  is now added once and links to the evidence research recorded for it.

## [0.7.1] – 2026-12-06

### Fixed
- **A bounced address stays bounced.** Looking up a contact again no longer
  pays the email verifier for an address on the do-not-contact list, and a
  verifier's "deliverable" no longer overwrites the bounce that put it there.

## [0.7.0] – 2026-12-06

### Added
- **Changes to sources are on the activity log.** Adding a source, accepting
  a suggested one, pausing, removing and restoring each leave an entry with
  the source's name, as adding or removing a competitor already did. Pausing
  or accepting a source another tab already removed now says so instead of
  reporting success.

### Fixed
- **The demo pipeline shows each deal in its stage.** Its example deals
  carried a display label ("Qualified") where the board expects a stage, so
  all three sat under Closed. A phone test now counts each stage tab.

## [0.6.0] – 2026-12-06

### Added
- **Wins from outside your profile are pointed out.** Settings → ICP's
  "How closed deals went, by criterion" now also counts deals added by hand
  or imported (they carry no profile), and when any win matched none of the
  profile's criteria a note says how many: "2 of 3 wins matched none of this
  profile's criteria". Deals found for another profile still do not count.
- **The rest of the legal set, drafted and gated.** A Data Processing
  Agreement mapped clause by clause to GDPR Article 28, a sub-processor page,
  a cookies and device-storage page, a page on how Huntloop uses AI, a
  security page with a vulnerability disclosure policy, a data-requests page
  for people who are not users, and a /legal index. Like the privacy policy
  they stay unlinked and out of search until every fact and decision in
  `lib/legal.ts` is supplied, and they mark each gap rather than guess.
- **Data requests from non-users have a tool.** `npm run data-request -w
  @huntloop/db` finds every workspace holding an address and its admins,
  and exports, suppresses or erases with the same database functions the
  product uses. Writes need `--confirm`.
- **The legal pages check themselves.** Four new audit checks: LEGAL-PROC
  fails when a vendor the code talks to is not on the sub-processor list,
  LEGAL-COOKIES when a file writes a cookie the list does not name,
  LEGAL-PAGES when a legal page is unlisted, ungated or behind sign-in, and
  LEGAL-FRESH warns when the compliance register is over 90 days old. The
  `/compliance-audit` command runs the quarterly review.
- **Projects inside a workspace.** Keep separate efforts apart without a
  second workspace: each project has its own opportunities, companies,
  campaigns, sequences, sources, saved views, products and AI memory, while
  mailboxes, the do-not-contact list, the team, billing and the activity log
  stay workspace-wide. Every workspace starts with a "Main" project holding
  everything it already had. Switch projects from the top bar; Settings →
  Projects creates, renames, limits a project to its members, moves or
  deletes it, and exports one project on its own. Products gain an audience,
  positioning and standing notes for the AI. Until the database update
  (migrations 0090 and 0091) is applied, there is one project and nothing
  changes.
- **Huntloop on a phone.** Below tablet width the app has its own shell: a
  dock at the bottom (Home, Discover, a key that changes with the screen,
  Outreach, Menu), a large title that shrinks as you scroll, sheets instead
  of pop-ups, pull to refresh, and swipes on rows (right acts, left defers,
  long-press for the rest, each with a visible button too). Needs you is a
  stack of cards, Pipeline pages through one stage at a time, and Inbox
  threads read as a conversation. Huntloop can be added to the home screen.
- **Choose how much the AI remembers.** Learn → Memory → Memory settings
  sets, for every AI feature or one at a time, whether it uses everything it
  knows, only the chosen product's notes, only the conversation in front of
  it, or nothing at all. Owners and admins set a workspace limit; each person
  can choose less for themselves, never more, and the page shows what is in
  force. Every AI feature now gets its memory from one place that applies
  these choices, and each run records which notes it was given. Until the
  database update (migration 0089) is applied, everything works as before.
- **A companion in the corner.** A small pixel-art character sits in a
  corner of every workspace page and does something that fits the page:
  fishing on Opportunities, researching on Companies, sorting cards on
  People, pushing a cart on Pipeline, drawing a chart on Performance. Click
  it for a line on what the page is for, common questions, the assistant
  and Contact us (`NEXT_PUBLIC_SUPPORT_URL`). It stays in the content area,
  so it never covers the sidebar, top bar or assistant panel. It steps aside
  while you scroll, and you can drag it to any corner or tuck it away.
  Settings → You → Companion turns it off, switches between the male and
  female character, and sets animation to Animated, Reduced or Still.
  Reduced motion on your device is respected.
- `Well`, the tinted box inside a card, in `@huntloop/ui` and the gallery.
- `audit:site` DS-07 fails the build on a colour utility that names no token,
  and DS-08 on Tailwind's default palette.
- **Sign-in links that work anywhere.** Emailed links can now open a "Sign
  in" page that works in any browser or device and is not used up by mail
  filters that open every link. It takes effect once the three Supabase email
  templates are changed (SETUP.md, Step 5); until then links behave as before.
- `/login` and `/signup` tell somebody already signed in who they are signed
  in as, with **Continue** and **Use another account**, instead of a blank
  form.
- **Sign out of other devices** on Settings → You ends every session except
  the one you are using.

### Changed
- **"What's new" lives in the footer now.** The hero no longer carries the
  changelog badge. The footer on every public page is redrawn without boxes:
  a blue light along its top edge, the mark and one line, a "See what's new
  in Huntloop" link with the version, the link columns, a thin bottom bar and
  a large fading wordmark.
- **Only the main button glows.** The running rim light is on the one main
  call to action of a screen; secondary buttons are plain again.
- **A new home page hero: the workspace plays itself.** The particle cloud
  is gone. Under the headline, three tabs (Needs you, Evidence, Outreach)
  run a short tour of the real workspace with a drawn cursor: companies
  arrive with a dated, sourced reason, the top score opens to show the facts
  behind it, and a draft built from those facts waits on Approve. It never
  sends. A tab jumps to its scene, a button pauses it, and with reduced
  motion each scene shows its finished state. Every company and person in it
  is invented, and it says so.
- **One screen per section.** Every home page section now fits the screen
  and the scroll snaps from one to the next. "Intelligence you can check"
  no longer pins to the scroll: its five benefits take turns by themselves,
  with a pause button, on every screen size.
- The small labels above each home page section are gone, and the problem
  section's text lines up with its heading.
- **"A list has names" plays by itself.** No buttons: while it is on
  screen it loops through the list, a sweep that reads each company, and the
  three with a reason, with a caption and a progress line for each beat.
  With reduced motion it shows the three and stays.
- **How it works keeps its story in order.** In each stage a result now
  arrives with the event that produces it, never before: Discover counts
  what it scans while the sweep runs, Research's claims follow their
  highlights, and a figure appears when it starts counting rather than
  sitting at 0. Track shows the sequence waiting until the reply arrives,
  and the draft types at a pace you can read.
- **Dark by default.** Huntloop opens in dark until you pick light, and a
  pick is kept as picked.
- **Cleaner floating panels.** Scrollbars are a thin floating thumb that
  stops short of a panel's rounded corners, and on the main page and the
  assistant they show only while the pointer is over them, so a panel's
  edge no longer has a line down it. Menus and the notifications and usage
  panels from the top bar now open on the same top line and right edge as
  the page and the assistant panel.
- The assistant's sparkle has one left-to-right gradient, blue to violet,
  everywhere it appears.
- The public site uses the workspace's own background colours, so the
  site and the app look like one place in both themes.
- **A new home page.** Eight sections in the order a visitor asks: what it
  is, why it matters, how it works, why to trust it, who it is for, why not
  a list, questions, start. Two new demos show memory you can limit and
  learning tested against a held-back group; a new "Who it's for" section
  covers the four use cases; the comparison gains a "Gets better" column.
  The mouse wheel is no longer captured between the first two sections. The
  Exchange and "learns your edits" examples are gone.
- Anonymous page views no longer ask the auth server who is signed in when the
  request carries no session cookie.
- **One public site.** The use-case, comparison, find, changelog and legal
  pages now share the home page's header and footer: the same links, the
  same "Create a workspace" button, and a footer on every page (four had
  none). The home page's sections each open with a small title, its
  alternating bands are visible in dark mode, and it closes on a centred
  call to action under the mark.
- The "See what Huntloop finds" button is always ready. It used to look
  switched off until a website was typed; it now says what it needs if the
  box is empty or not a website.
- "Where Huntloop is the wrong tool", "When to choose a list tool instead"
  and "What to expect" are plain notes rather than orange warnings.
- **The accent only where you can act.** A disabled or not-yet-available
  primary button is now a neutral grey with a readable label instead of a
  faded accent. Hovering or pressing a secondary button no longer tints it. The
  "Demo data" bar and "Illustrative figures" notes are neutral rather than
  orange, so the warning colour is kept for things that are actually wrong.
- **No boxes inside boxes.** Figures on Learn and Experiments, messages in an
  Inbox thread and the opportunity assistant, Outreach sequence steps, ICP
  personas, plan usage, two-step devices, Privacy's danger zones and
  Performance's milestones are tinted areas inside their card instead of
  bordered cards inside cards.
- The design system documents the accent budget and how the light and dark
  themes are designed as a pair (`docs/architecture/design-system.md`).

### UI and UX
- **A calmer look, still Meridian blue.** Controls are squared (8px corners,
  only status dots stay round), the dark theme uses neutral greys rather than
  tinted ones, panels sit on layered surfaces, and presses and openings move
  on one shared spring.

### Security
- A member could point a record's project at a project in another
  workspace: the database checked only that the project existed. Every
  project reference now goes through the same same-workspace check as every
  other reference (migration 0092).
- **Sign out signs out.** It used to end every session on every device, and
  when Supabase could not be reached it kept this browser signed in while
  showing the sign-in page. It now ends this session only and always deletes
  the session cookies.
- Session cookies are HttpOnly: page scripts can no longer read them.
- Changing your email no longer reveals whether the new address already has
  an account.
- Deleting your account signs this browser out, and the "only owner" refusal
  reads plainly.
- **Two-step sign-in covers account deletion.** Migration `0088`: deleting
  your account, moving a workspace's setup step and writing to its audit
  trail now need the second step from anyone who has an authenticator, as
  everything else has since `0077`.
- An optional bot check (Cloudflare Turnstile) on sign-in and sign-up, on
  once `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set together with Supabase's
  CAPTCHA protection (docs/operations/accounts.md).

### Fixed
- On a phone, a page header's main button could be narrower than its own
  label ("Add to campaign" was 116px around 126px of text), because the
  44px touch-target floor replaced the rule that keeps a button at least as
  wide as its content. It now keeps its label's width. This was also why an
  opportunity page failed the sideways-scroll and accessibility checks on
  CI now and then.
- **The checks pass again (red since 5 Dec).** On the home page's "A list
  has names", companies already read were dimmed to 2.5:1 contrast and are
  now muted grey at 4.5:1 or better. The accessibility scan of public pages
  reads each animation's finished state (reduced motion) rather than
  whatever frame it lands on. The dock and sidebar use the layer token for
  stacking. The learning simulation no longer fails at random (about 2 runs
  in 5). The sideways-scroll test now names the element that overflows.
- Six lists that had no limit (projects, project members, memory settings,
  draft domains, a project's saved searches) are capped, and Memory settings
  reads the workspace's row and yours instead of every member's.
- **The privacy policy now names every service that receives personal
  data.** Resend (Huntloop's own email) and Cloudflare Turnstile (the
  sign-in bot check) were missing, and so were three of the seven cookies
  (`hl-vision`, `hl_seen_*`, `hl-project-*`). It also says where data
  is hosted (Sydney), covers the free domain check and US state privacy
  rights, and no longer promises that deleted workspaces are removed
  unless a retention period is set.
- **The terms' paid-plans section was the wrong way round:** it would have
  shown a "requires legal review" block the moment the page went live.
  The terms also gain a section on ending the agreement and link the DPA.
- Signing up from /find to buy something makes a buyer's workspace again
  and opens it on your requests. Since the two-screen onboarding, the
  "buy" choice was dropped and you got a seller's workspace.
- **Pages fit the room they have.** Page layouts used to switch to side-by-side
  columns by the width of the window, so with the sidebar and the assistant
  panel open they squeezed three columns into a narrow strip (Settings → You
  showed colour options a word wide). Pages, tables, cards and their spacing
  now follow the width of the content area: they stack when it is narrow,
  whatever the window size, and the assistant panel's content follows the
  panel's width.
- The favicon, home-screen icon, link preview image and email logo still drew
  the mark's dot in an old colour; they now use the app's Meridian blue, and
  product emails, the error page and the unsubscribe page follow the current
  palette.
- Learn's figure boxes, the Ops job table's row lines and the onboarding
  objective tick named colours that do not exist, so they were drawn in the
  text colour (a dark tick on the dark accent in light mode).
- "On" in Assistant settings was too faint to read in light mode (3.4:1).
- A failed sign-in says what happened: an expired link, a link opened in a
  different browser, and a cancelled Google sign-in each have their own
  message instead of "the link was cut off when it was copied".
- Somebody with two-step sign-in now lands in the workspace they last used
  (or the workspace picker) after entering their code, not always their
  oldest workspace.
- The Filters button on Opportunities says how many filters are on.
- The checks pass again (red since 3 Dec): the phone shell, dock, sheets and
  sidebar use the type, layer and radius tokens instead of hand-written
  sizes, new `as any` casts are typed, and three end-to-end tests follow
  the two-screen onboarding and no longer depend on each other.

### Documentation
- **docs/status/owner-actions.md**: everything only the owner can change,
  section by section (now, later, other), checked against production on
  6 Dec 2026. The status page is re-checked against `/api/health`.
- **docs/legal/**: a compliance register of every gap and what is waiting
  on the owner or a lawyer, laws by market with sources, a record of
  processing, a draft legitimate interests assessment, the data-request
  and breach-response runbooks, and the compliance loop.

### Database
- 0090 adds projects and project members, a default project per workspace,
  `project_id` on project tables with a fill trigger and members-only row
  security; 0091 adds product profile fields; 0092 adds every
  `project_id` to the same-workspace reference guard.

## [0.5.0] – 2026-12-01

### Added
- A two-screen start (`design/redesign/`, approved): **About you** asks name,
  role, company and an optional website; **What do you want to do?** takes
  any of eight objectives. The workspace opens straight after, and the
  website is read in the background. "No company yet" gives a personal
  workspace with nothing blocked.
- **Getting started** on Home: what Huntloop understood from the website (or
  that it is still reading it), three starting actions in the order of the
  objectives picked, and milestones up to the first meeting. It can be
  collapsed or hidden, and hides itself when every milestone is done.
- An **AI Assistant** button in the top bar (⌘J / Ctrl+J) opens the
  assistant beside any page: docked, resizable and remembered on desktop, a
  full sheet on phones. It shares its conversations with Learn → AI
  Assistant, and **Expand** opens the same thread there.
- A usage chip in the top bar shows the opportunities left this month and
  opens every plan limit.
- New pages: Contacts → People and Saved lists; Learn → Experiments; Learn →
  AI Assistant → Business knowledge, AI context, Preferences & instructions
  and Assistant settings; Settings → Overview (with search), Usage &
  activity, Mailboxes & domains (the daily MX/SPF/DKIM/DMARC check, in plain
  words) and Sending rules.
- Migrations `0083`–`0087` (objectives, assistant runs and UI state, profile
  provenance, saved lists, assistant instructions and permissions). Written,
  **not applied**: `LATEST_MIGRATION` now names `0087`, so a deployment
  reports a partial schema until they are.

### Changed
- The sidebar is seven sections: Home, Discover, Contacts, Outreach,
  Pipeline, Learn (with an AI Assistant group) and Settings at the foot,
  grouped Workspace, Outbound, Data and Admin. Hunt, Engage, Company, Team
  and Operate are gone; every page they held has a place in the new ones.
- Renamed: Command Center → Home, Analyze a URL → Research a company,
  Imports → Import a list, Sources → Searches & sources, Outreach → Drafts &
  campaigns, Ask Huntloop → AI Assistant (its pages: Conversations),
  Product → What you sell, ICP → Who buys it, Members → Team.
- What Huntloop has learned about how you work moved from Settings → You to
  AI Assistant → Preferences & instructions, and Experiments from What
  we've learned to their own page. Each has one home.
- `/welcome/start` now redirects to the new start.
- Guardrails on every test. A change that raises bounces, unsubscribes or spam
  complaints among the people it touches counts as hurting results, whatever
  its reply rate says, and is switched off automatically like any other
  change that hurts. Each experiment shows the guardrail beside its result.
- Any scoring rule can now be tested, not only ones an analysis proposed:
  **Test it** on Settings → Scoring holds the rule back from a random share
  of companies and reports the verdict on What we've learned → Experiments.
  Editing a rule's condition or effect while it is under test ends the test.
- The writing habits Huntloop learns from people's edits are tested too,
  pooled across everyone who has the same habit. A habit that helps is kept
  without asking anyone; one that hurts replies is paused for everyone who
  has it, they are told, and it is not learned again.
- A weekly check of whether scores still predict replies, on What we've
  learned → Do scores still predict replies? When scores rank replies clearly
  worse than before, or upside down, owners and admins are told once, and the
  next analysis is asked to look for what changed.
- A habit the pool keeps is still checked person by person. Anyone whose own
  drafts it clearly does not help has their copy paused and is told;
  everyone else keeps it.
- The weekly score check also notices when scores move up or down as a whole
  without replies following, for example more companies scored 70 or above
  while those reply less often than they did.
- Owners and admins can turn guardrails, habit tests and the drift check on
  or off under How changes are tested.

### Documentation
- [The learning loop](docs/architecture/learning-loop.md) describes
  guardrails, testing hand-written rules, habit tests and drift checks, and no
  longer lists them as planned. The status page, roadmap, feature reference,
  engine reference, master guide, COMMAND.md, README and the home page answer
  on improving over time are updated.
- The Product Encyclopedia (edition 4) gains entries for experiments,
  guardrails, testing a rule you wrote, testing learned habits and the score
  check, with glossary terms and the job figure at forty-two jobs. The Product
  Overview and the pass 22 results are rebuilt from the updated catalogue.

### Engineering
- `check_score_drift` reads every workspace a page at a time and checks at
  most 200 a day, so no workspace is left out on a large deployment. Old
  "not enough data yet" checks are pruned after each new check.

### Database
- Migration 0082 adds habits as a test subject, whose draft each habit
  exposure was, `experiment_counts_by_user()`, `experiment_habit_exception()`,
  `experiment_guardrails()`,
  `score_calibration()` and `score_health`, ends a rule's test when the rule
  is edited, pauses a reverted habit for everyone who has it, and adds a
  `score_drift` notification.

## [0.4.0] – 2026-12-01

### Added
- Every change Huntloop learns is now tested before it is trusted. Approving a
  finding that adds a scoring rule or a writing note starts an experiment: the
  change applies to most companies and is held back from a random 20%, and a
  daily check compares the two groups with a statistical test. You see the
  hypothesis, the counts and rates per group, the p-value and the interval on
  What we've learned → Experiments, and decide to keep or revert.
- A learned change that makes results worse is switched off automatically, and
  owners and admins are told. Workspaces can turn this off.
- The weekly analysis now reads what earlier changes showed: what was
  validated, what failed, what is under test and what was rejected. It cannot
  propose a failed or rejected change again.
- Owners and admins can set how changes are tested: the share held back, the
  minimum sample, the observation window, the deadline, how many tests run at
  once, and automatic revert.

### Changed
- Undecided findings are listed in order of expected value: confidence,
  support, agreement and how directly approving one changes what Huntloop
  does.

### UI and UX
- The home page explains that approved changes are tested against a
  held-back group, with a new answer on whether Huntloop improves over time.

### Documentation
- New: [The learning loop](docs/architecture/learning-loop.md), the eight
  stages, the statistics, the guardrails, and what is implemented, validated
  and planned. The status page, product docs, feature reference, engine
  reference, master guide and README describe it.

### Engineering
- The unused `ActionRail` component is removed from the UI package. The Needs
  you queue replaced the dashboard rail it was built for, snooze included.
- Saving any organisation setting no longer drops keys the profile parser does
  not know; `settings.learning` is carried through.

### Database
- Migration 0081 adds `learning_experiments` (the ledger: hypothesis,
  prediction, holdout, verdict, decision) and `experiment_exposures` (which
  opportunity was in which group), `experiment_counts()`, triggers that keep an
  experiment's state in step with its rule or note, and an `experiment_verdict`
  notification.

## [0.3.7] – 2026-12-01

### Engineering
- The in-process test database, PGlite, moves from 0.2 to 0.5.16, which runs
  Postgres 18 instead of 16. Every migration, security and job suite passes
  on it unchanged. The schema reference generator now skips the NOT NULL
  constraints Postgres 18 records separately, since the column tables already
  show them. 0.6 waits until it has been out for two weeks.

## [0.3.6] – 2026-12-01

### Database
- Migration 0078 drops four reporting views nothing read: `angle_performance`,
  `persona_performance`, `spend_by_period` and `pipeline_throughput`. The app
  computes those figures itself, and no data is lost. `discovery_performance`
  stays, because the Sources page reads it.
- Migration 0079 drops `provider_budget_for_org()`, a wrapper nothing called.
  The budget check every provider call makes (`provider_budget_state()`) stays.
- Migration 0080 drops the `company_gaps` table, which nothing ever wrote or
  read, and redefines `merge_companies` without the step that moved its rows.

## [0.3.5] – 2026-12-01

### Engineering
- Dead code removed: the old Exchange notices reader and its mark-read action
  (the Updates feed replaced both on 29 November), an unused plan-limit
  formatter and an uncalled onboarding `nextStep` helper. Onboarding's data
  layer now uses the goal and role checks from `lib/onboarding/steps.ts`
  instead of keeping its own copies.

## [0.3.4] – 2026-12-01

### Documentation
- The Product Encyclopedia now comes in a dark edition too
  (`Huntloop_Product_Encyclopedia_Dark.pdf`), with the dark product screenshots,
  like the Product Overview.

## [0.3.3] – 2026-12-01

### Security
- A development dependency, cross-spawn (used by the linter), is updated to
  7.1.2 for a critical advisory published on 1 December 2026
  (GHSA-ghv9-86vm-4v8m). The running site never used it.

### Documentation
- The Product Overview screenshots are retaken against the current build, in
  both themes. The opportunity list now shows saved views, and the inbox crop
  shows the whole draft with its buttons.
- The Product Overview now pictures a competitor battlecard (on the research
  page) and the public changelog (on the status page), and the status page
  records production as complete through migration 0077.
- The Product Encyclopedia (now 130 pages) shows seven product screens beside
  their entries: opportunity, saved views, Needs you, inbox, battlecard,
  changelog and an Exchange request. Its page footer now reads edition 3.

## [0.3.2] – 2026-12-01

### Documentation
- The Product Overview (light and dark) and the Product Encyclopedia are
  rebuilt for release 0.3.1. The encyclopedia, now edition 3 at 126 pages,
  adds 19 entries for the work shipped on 1 December and records two-step
  sign-in as enforced by the database. The capability catalogue counts 269
  capabilities and marks the restore drill as partial (runbook and check
  built, drill not yet run).

## [0.3.1] – 2026-12-01

Needs database migration **0077**.

### Security
- **Two-step sign-in is enforced by the database.** Someone who has turned on
  an authenticator app and has only followed the email link can no longer
  read or change any workspace data, even by calling the API directly with
  that first-step session. Entering the code restores everything. People
  without an authenticator are unaffected (migration 0077).

## [0.3.0] – 2026-12-01

### Added
- **Versioned releases and a public changelog.** Every deployment that carries
  a change becomes a numbered release (semantic versioning, MAJOR.MINOR.PATCH)
  with its date, split into new features, enhancements, UI and UX,
  performance, security, fixes, deprecations, removals and breaking changes.
  The new **/changelog** page lists every release, the site footer shows the
  current version, and `/api/health` reports it. What's new in the app shows
  the same releases.
- **Plan-limit emails.** Owners and admins now get an email, as well as the
  in-app notice, when a monthly limit is four fifths used and when it is
  reached. Only these two notices are emailed. Turning off **System** under
  Settings → You → Notifications stops them. Needs an email sender
  (`RESEND_API_KEY`, `EMAIL_FROM`); without one nothing is sent (migration 0076).
- **Saved views.** On Opportunities and Companies, **Save this view** keeps
  the current filters (priority, product, search, stale, sort) under a name
  of your own; one click puts them back. Views are yours alone, up to 20 per
  screen, and read-only members can keep them too (migration 0075).
- **A battlecard for each competitor.** On a competitor's page, **Write the
  battlecard** turns what is on file (your team's notes, deals won and lost
  where they were present, loss reasons, what they say about themselves)
  into a short summary and talking points. Every sentence shows what it rests
  on, and it cannot state a number the record does not contain. Without a
  model connected it quotes the first two facts as a worked example.
- **Who in the buying group you can reach.** An opportunity whose profile
  has personas lists each one: someone with a verified address, an
  unverified one, found with no usable address, or nobody found yet.
- **Rules from your own corrections.** When you move three or more companies
  in the same industry the same way (down, or up), Settings → Scoring
  suggests the rule that would do it for you. Proposing it saves it switched
  off, so you can preview it before it changes any score. No AI needed.
- **How closed deals went, by profile criterion.** Settings → ICP shows, for
  each industry, region and size in the active profile, how many deals found
  for it were won and lost, and how many closed deals matched none of them:
  the wins that came from outside the profile.
- **Results by score dimension.** Performance shows, for each of the eight
  score dimensions, how the period's contacted companies did when that
  dimension was high, middle, low or unknown: replies and wins, with a rate
  once there are ten companies. It tells you which parts of the score line
  up with results.
- **Wins beside losses, per competitor.** A competitor's page now lists the
  deals you won at companies known to use, evaluate, have left or mention it,
  next to the deals lost to it, and the competitor list counts both.
- **What each source led to.** On Sources, every source that produced
  something now says what came of it over the last 90 days: companies,
  qualified opportunities, meetings and wins. Saved searches get the same
  line, so a source or search that never leads anywhere is easy to spot.
- **Time to the first opportunity.** Performance now says how long after the
  workspace was created the first opportunity arrived, in minutes, hours or
  days, where it used to say only "day 0".
- **How the score moved.** An opportunity scored more than once shows each
  scoring, newest first: the score, how much it changed, when, and which of
  the eight dimensions moved it.
- **Two-step changes in the activity log.** Turning on two-step sign-in, and
  removing an authenticator, now appear in the workspace's activity log, so an
  administrator can see when someone's sign-in protection changed.
- **Pages that change.** A source that is a single page, such as a company's
  pricing or careers page, is compared with its last reading. When it changes
  in earnest (several sentences, or any price), the change is recorded on
  that company as dated evidence quoting the new text, and the company is
  scored again. Only short fingerprints of the page are kept, never a copy.
- **Why an address is not used.** When none of a contact's addresses will be
  emailed, the opportunity page shows the address struck through and says
  why: it bounced, they asked not to be emailed, it is on the do-not-contact
  list, the verifier could not confirm it, or the provider withheld it.
- **The home page's questions, for search engines and assistants.** Every
  question and answer in the home page's help is now also published as
  `FAQPage` structured data, word for word, from the same list the page shows.
- **A scorecard for each data provider.** Operate now shows, per provider
  over the last 30 days, how many calls it answered, what it cost in credits,
  and of the email addresses it supplied, how many were confirmed and how many
  later bounced. The workspace's own numbers, not the provider's sales page.
- **How each mailbox is doing.** Under every connected mailbox on Outreach:
  the last 30 days of sends, and how many bounced, opted out or answered
  negatively, against Gmail's and Yahoo's 0.3% spam line and the usual 2%
  bounce warning. Complaints show only when one was reported; a personal
  mailbox is never told, so the line does not print a reassuring 0%.
- **A home page that moves by itself.** The examples under the headline turn
  on their own and still answer a drag, a key or an arrow at once, with a
  button to pause them. The scattered list of companies sorts itself as you
  scroll to it. The questions section has grown to 43 answers, searchable and
  grouped by topic, with the most asked shown first. The benefit tiles and
  the seven-stage loop play themselves too, each with a pause button; the
  loop never approves anything on its own.
- **Results for each step of a campaign.** Under every email step that has
  gone out: how many were sent, replied, replied warmly, booked a meeting or
  opted out, credited to the last step sent before the answer. A reply rate
  appears from ten sends, with its range; below that the step says there are
  too few sends to tell.
- **Notifications you can act on.** A join request has Approve and Decline
  on its row, and an Exchange introduction request Accept (which asks once
  more, since it names both sides) and Decline, in the bell and on Updates.
  Several updates about one thing ("New reply" twice on a thread) collapse
  under the newest, with "+ 1 more like this".
- **Settings → You holds every notification setting**: what reaches the
  bell, the daily digest and assignment email (moved from Settings →
  General), and Exchange alerts (moved from Exchange → Notifications, which
  now goes there).
- **What's new** (⋯ → What's new): this changelog, in the app.
- **Pipeline has a Table view** beside the board, sortable by company,
  stage, owner, value and next step.
- **Search knows the page you are on**: "On this page" offers what the page
  can do (on an opportunity: ask about it, set the next step, add it to a
  campaign, mark it not a fit). A command that would send or spend takes you
  to the page's own button instead of running. Type `>` for commands, `#`
  for companies, `@` for people, or press Tab to switch between All, Pages,
  Commands and Records. It opens just under the bar.
- Icon buttons show their name (and shortcut) on hover and on keyboard
  focus. `c` opens Create.
- On a phone, Opportunities' filters sit behind one **Filters (n)** button.
- The workspace menu lists the workspaces you opened most recently first.

### Changed
- **One left edge per page.** Section headings, tabs, figures and card borders
  now start where the page title does; only what is inside a card is
  indented. Text buttons that start a line line up with the text above them,
  the gap between sections is the same on every page, and a page header's
  controls scroll inside the screen instead of pushing past it on a phone.
- **The home page's navigation sits in the centre**, the logo takes you back
  to the top, and each section fills the screen so a jump lands it cleanly.
  Pricing is no longer on the home page: start with a workspace, and see your
  plan's limits inside the app.
- **The home page follows your theme all the way down.** The loop and the
  closing section were always dark; in light mode they are now light. The
  bar at the top is thinner, the examples under the headline change names
  faster while resting on each as long as before, and the questions keep
  their search and topics beside them so the most asked fit on one screen.
- On Opportunities, the search bar stays at the top as you scroll, and with
  rows ticked it is the bar with their bulk actions.
- Every page's title, badges and actions use one header, record pages
  included, so they line up the same way everywhere. The location trail no
  longer squeezes its crumbs to a letter each on a narrow screen.
- The public site uses the same type sizes as the app.
- The Needs-you count in the sidebar stays current: it is asked again after
  each page change, when the window regains focus, and every minute while
  the tab is visible (never while it is hidden, and backing off to five
  minutes after errors). It used to show the number from the last full page
  load. The count ranks the queue without reading the context the cards
  need. Step 6 of `design/navigation/PLAN.md`.
- The top bar is 48px instead of 64, and from desktop width its left block
  is exactly the sidebar's width, so the search field is centred over the
  page. With the sidebar panel hidden, the workspace switcher becomes the
  mark alone, over the rail. The sidebar, the ⌘K palette's pages and the
  audit now read one route registry (`apps/web/lib/navigation/registry.ts`),
  and `audit:site` NAV-04 fails when a page has no entry. ICP carries its AI
  badge under Settings as well as Company. First of eight steps in
  `design/navigation/PLAN.md`.
- On a touch screen every control is at least 32px: small buttons, icon
  buttons, segmented controls, tabs, the ask-about chips, the theme toggle
  and close buttons. Desktop layouts do not move.
- Checkboxes are rounded everywhere: a 20px box with a 6px radius, a grey
  hairline when empty, and the brand blue with a white tick when ticked (a
  dash for "some"). One rule in `tokens.css` paints every native checkbox, so
  there is no square one left and a new one is correct without a class. The
  empty box's edge is 3:1 against its ground in both themes (new token
  `border-line-control`), the table's tap area stays 32px, and `/kitchen-sink`
  shows every state.
- The design system is written down and enforced
  (`docs/architecture/design-system.md`). Type, radius, layer and motion
  values are named tokens (`text-ui`, `rounded-tile`, `z-(--hl-z-popover)`,
  `duration-(--hl-duration-fast)`), and every hard-coded one in the app has
  moved onto them: 887 font sizes, 72 durations, 23 radii, 8 layers. Motion
  now follows reduced-motion everywhere. `audit:site` fails on a new
  hard-coded value (DS-01 to DS-05). `/kitchen-sink` opens with the
  foundations and every button, form, note and navigation state, with a
  theme switch.
- Spacing by role: `p-card`, `mt-section`, `space-y-stack`, `gap-grid` and
  the page gutter are named tokens with their phone and desktop values in
  one place. The product is tighter: cards inset 12px on a phone and 16px
  on a desktop (from 16 / 20), pages 16 / 24px (from 16 / 32), sections
  16 / 24px apart, table rows 40px. Stat cards put their link on the
  value's line and are about 112px tall on desktop, from 140. Fifteen boxed
  callouts share the card inset. `audit:site` DS-06 keeps hand-written
  breakpoint pairs out.
- Section headings line up with the text inside the cards under them
  instead of with the cards' borders, on every page and at every width.
  Stat cards and Needs-you queue cards take the standard card inset so the
  line holds.
- Small targets reach WCAG 2.2's 24px: table checkboxes have a 32px tap
  area, and back links, CSV links and the snooze button a larger hit box.
- A component's caller now wins over its defaults (`cnOverride`): large
  buttons keep their 12px radius, icon-only buttons lose the stray padding,
  and the account menu's initials keep their size.
- A compact layout for every in-app page, on phones and desktops
  (`design/compact-redesign/PLAN.md`). Cards built from a header and a body
  no longer pad twice (text sat 40px in from the border on 63 cards); pages
  share one set of gutters (16 / 24 / 32px); page titles are 30px (24px on a
  phone); stat cards sit two to a row on a phone with their links level; the
  demo notices take one line each. Phone pages are 19% shorter in total, the
  Command Center by a third.

### Fixed
- An address that had bounced or opted out was still shown on an
  opportunity as a working email link when its verification said
  deliverable. Sending already refused it; now the page agrees.
- Recent pages in search showed names with the letter "s" missing.
- Opening one Exchange notification marked every Exchange notification
  read. It now reads only that one (migration 0074); **Mark all read**
  still reads them all.
- The search box opens with suggestions before you type: the top of Needs
  you, the last pages and records you opened here, what you can create,
  then every page. A question ("who replied this week?") gets an **Ask
  Huntloop** row that opens the assistant with it filled in; nothing is
  sent until you press Send. `/` opens it, and **⋯ → Turn off single-key
  shortcuts** turns `/`, `?`, `[` and `]` off for anyone who needs them
  off. A viewer is no longer offered "Analyze …", which their role cannot
  run. Step 4 of `design/navigation/PLAN.md`; all eight steps are done.
- An opportunity opened from the list has **‹ 3 of 12 ›** at the top, and
  `[` and `]`, through the list in the order and with the filters you left
  it. Opened any other way, there is none. Outreach and Outreach log are
  tabs under one heading. Twenty-eight pages share one page header
  (`PageHeader`), so titles, descriptions and actions sit the same way
  everywhere. Step 3 of `design/navigation/PLAN.md`.
- The workspace name at the top left is a menu now: your workspaces with
  your role in each, and choosing one keeps the page you are on. A **+**
  button gathers every "add" in one place (analyze a URL, add a company,
  source or competitor, import, invite a teammate), with the current
  section's first; it opens each page's own form. **⋯** holds help,
  keyboard shortcuts, feedback and the home page. The account menu is now
  who you are, the workspace, theme and sign out, with Notifications and,
  for admins, Members and Activity log. Onboarding and the workspace picker
  have a Sign out. Step 5 of `design/navigation/PLAN.md`.
- A bell in the top bar. It shows a number when something waits on you (a
  join request, a reply on a Hot opportunity, a plan limit reached), a dot
  when there is only news, and nothing otherwise. On a laptop it opens the
  newest notifications by day, with category chips, an Unread switch, Mark
  all read and the Needs-you count; on a phone it opens the new Updates page
  (`/updates`), which also has Archived. The database writes each
  notification where the event already lands (migration 0073): join
  requests, inbound replies, opportunities turning Hot, assignments, people
  joining and usage crossing 80% and 100%. Settings → You → Notifications
  mutes a category. Exchange updates appear under Exchange, and the old
  Exchange → Updates page redirects there. Steps 7 and 8 of
  `design/navigation/PLAN.md`.
- The top bar says where you are: the section and the pages above this one
  (Hunt › Opportunities), with the page's own name joining once its heading
  scrolls away. On a phone a record or child page shows `‹ Opportunities` in
  its place. Tab titles name the page and its section ("Opportunities · Hunt
  · Huntloop"), from the same route registry as the nav. The back links on
  opportunity, company and competitor pages, the Settings eyebrow and the
  dashboard's workspace eyebrow are gone: the trail says it. Pages headed
  differently from their nav row now match it ("What we’ve learned",
  "Prospect demand", Exchange "Privacy" and "Notifications"), and
  `audit:site` NAV-05 fails if one drifts again. Step 2 of
  `design/navigation/PLAN.md`.
- Needs you can be worked from the keyboard: Tab to the list, then **j**
  and **k** (or the arrow keys) move between items, **Enter** opens one and
  **s** snoozes it. The list is one tab stop, and the keys act only while an
  item itself has focus, so typing in a form is never taken over.
- Settings → Activity has **Download CSV**: the whole activity log, oldest
  first, for owners and admins, with the screen's labels beside the raw
  action codes. The screen still shows the newest 200. Each download is
  itself recorded.
- Settings → General shows **Plan and usage**: model runs, emails,
  enrichments and qualified opportunities this month, and seats, each as
  "412 of 1,000", with a warning from four fifths of a limit. Until now a
  team learned of a limit only when an action was refused. Every member
  sees it; a counter that cannot be read says so instead of "unlimited".
- Performance → Where replies come from has a **Won** column, so each split
  (priority, source, trigger, channel, owner, product) shows wins after the
  first contact beside replies and meetings. Under Priority it is the check
  on the score: whether Hot companies are won more often, not only answered
  more often. The segments CSV carries it too.
- The site describes itself to machines, in its own words: JSON-LD on the
  home page (the organisation and the product, no prices or ratings),
  `/llms.txt` for AI assistants (built from the same lists as the use-case
  and comparison pages), and `/.well-known/security.txt` (RFC 9116), which
  stays a 404 until a contact address is supplied in `lib/legal.ts`.
  `audit:site` checks all three (SEO-MACHINE).
- Two-step sign-in. Settings → You adds an authenticator app (scan a QR code
  or type the key, then confirm with a code), up to two per person so a spare
  device can stand in for a lost one. Once on, the email link is followed by
  a six-digit code before any workspace page opens; removing an authenticator
  takes a current code. Built on Supabase Auth's factors: no migration, and
  Huntloop stores no secret. The database does not yet refuse a first-step
  session's direct REST calls (ML-2b, a migration).
- **Needs migration 0072.** Settings → You takes a profile picture. It is
  cropped to a 256px JPEG in the browser, stripped of location and camera
  details, and shown in the account menu, which now also uses the name edited
  there. 0072 limits `profiles.avatar_url` to an https URL or such an upload.
- The ⌘K palette offers actions for what you type: "Analyze stripe.com" opens
  Analyze with the address filled in (it never starts a run), "Opportunities
  at …" filters the list to a company, and "Show hot opportunities" and its
  siblings open a priority view. Pages that match still come first.
- The approval screen shows the person approving what the send gate and the
  banned-phrase list find in a draft (an unfilled placeholder, a link to
  somewhere neither side owns, "touch base"…), as advice under **Check
  before you approve**. Both checks existed, but the gate ran only before
  unattended sends and the banned list only on the AI's own output, although
  the list was documented as applying to a person's edits too.
- The ⌘K palette always reopens empty. Pressing Escape and then ⌘K quickly,
  especially after a jump, could bring the last query back.
- Performance's period picker no longer makes the page wider than a phone.
- On a phone, 22 rows with a name and controls (Sources, Members and
  Assignments among them) let the controls wrap instead of crushing the name
  to a column one word wide; so does the opportunity page's "Recommended" box.
- Compact selects in toolbars and rows draw at the 32px they ask for, level
  with the buttons beside them, instead of 40px.

### Documentation
- **A restore drill, ready to run.** `docs/operations/restore-drill.md` walks
  through restoring the database into a throwaway project, and
  `npm run db:restore-check` checks the copy without writing anything: the
  newest migration, row-level security on every tenant table, views that run
  as the caller, no rows crossing workspaces, and row counts to compare with
  production. The drill itself has not been run yet.
- The master guide no longer calls the Exchange unbuilt, counts 71 migrations,
  and lists the current owner blockers. The specification pack is marked
  historical.
- `/complete-project` (`.claude/commands/`) works through the remaining
  code-side items one pull request at a time.
- The feature reference (`docs/product/features.md`) is generated from the
  capability catalogue by `node scripts/features-doc.mjs`, and `audit:site`
  fails when the two disagree (DOC-FEATURES). The hand-written page dated
  from September and contradicted the code. The catalogue now records the
  profile picture and the engine-stopped alert as built, and the bare domain
  as live. The status page and master guide count migration 0072.

### Engineering
- Releases are cut by `scripts/release.mjs` after CI passes on `main`
  (`.github/workflows/release.yml`): it dates `[Unreleased]` as the next
  version, sets it in `package.json`, regenerates the site's changelog data,
  then the job commits, tags `vX.Y.Z` and opens a GitHub release. Rules and
  headings: `docs/operations/releases.md`; `audit:site` DOC-RELEASE checks them.
- An evaluation for email drafting (`packages/ai/evals/personalize-message`):
  20 reviewed cases run through the real task and graded by its own
  validation, the send gate, house rules and a Claude Sonnet 5.5 judge on
  grounding, with a report per run. Its self-test runs in `npm test` with no
  API call; `npm run eval:drafts -- --live` measures the first live run once
  a key exists.
- Lint reports no warnings: three unused `eslint-disable` directives are gone.
- The two longest test files are split by subject: the engine's into twelve
  files under `packages/jobs/scripts/verify-jobs/` (the same 648 checks), and
  the migrations suite into thirteen under
  `packages/db/scripts/verify-migrations/` (the same 771 checks, in the same
  order).

## [0.2.0] – 2026-11-26

Everything since `v0.1.0`. Needs database migrations **0046–0071**, all
applied to production; the Migrate database workflow now applies new ones on
push.

### Engine-stopped alert
- Every engine tick, from GitHub Actions or Inngest, checks in to a Sentry
  cron monitor (`engine-tick`). With `SENTRY_DSN` set, two missed or failed
  check-ins open a Sentry issue; add a Crons alert rule to be notified.
- `/api/health` reports `jobs.heartbeat`, the age of the last sweep, and
  answers 503 when it is over 15 minutes or no sweep has ever run. The queue
  lag alone could not see a stopped engine on a quiet queue.

### Cleanup
- Superseded documents, design comps, retired logos and dead code removed;
  one status page replaces six. Everything removed is kept at the
  `pre-cleanup` tag.
- Duplicated code merged (unsubscribe page, rule schema, AI evidence text);
  scoring rules are validated on save, and rules over 12 conditions are refused.
- Dependencies used but undeclared are now declared; Stripe variables no code
  read are gone.
- Upgrades: typescript-eslint 8.74 (`npm audit`: 0 advisories),
  `@supabase/ssr` 0.12, `@anthropic-ai/sdk` 1.14, `lucide-react` 1.81.
- The hand-paste file for migrations 0024–0027 is retired.

### Changed
- The home page is rebuilt as seven sections, with examples a visitor can try.
  `LIVE` in `(marketing)/page.tsx` controls the not-live-yet wording.

### Fixed
- Signing in without an account no longer reports a wrong address, which also
  revealed who has one. Limits and mail failures have their own messages.
- Autonomy 2 (“Approve the first”) sent the first message without approval.
  It now waits for a person; follow-ups then send.
- The website, onboarding and draft terms no longer say there is no autonomous mode.

### Performance
- Functions run in Sydney, beside the database.
- The home page keeps the public plans for five minutes.

### Pass 22 gaps: needs migration **0071**
- Jump-to finds companies, opportunities and people.
- Settings → You edits your name, kind of work and sign-in email.
- Assignment emails can be turned off per person.
- Scoring and Analyze fill the problem, approach, gap and use case.
- Two Exchange rules and workspace purging are built and off
  (`exchange_policy`, `WORKSPACE_PURGE_DAYS`).
- Product email goes only to an address Auth confirmed.

### Pass 22 fixes
- The opportunity agent and Ask Huntloop save their conversations again: a
  question's row now carries the same columns as its answer's.
- Rescoring works after a person has set the priority; their priority stays.
- Learning credits sources with what they found; a failed read fails the run.
- The new owner of an opportunity is emailed. No migration is needed.
- Audit checks DATA-C11 (filter columns) and AI-TURNS.

### Outreach safety
- An opt-out ("remove me", "stop emailing me", a bare "STOP") or a bounce from
  `mailer-daemon`/`postmaster` is recognised by rule before any model call, so
  it suppresses the address even with no API key or an exhausted quota.
- A sequence step is not sent when the recipient has written back since the
  last email and that reply has not been answered, classified or not. An
  out-of-office does not count; a reply sent from the inbox is never held.
- Campaigns at autonomy 2+ only email verified addresses.
- A mailbox stops sending when more than 5% of its last 14 days' sends bounced
  (from 10 sends), with the reason on the mailbox.
- At autonomy 2+ a draft is checked before it leaves, unfilled placeholders,
  empty subject or body, oversized body, active HTML, and links outside the
  sender's, recipient's and organisation's own domains, and goes back for
  approval with the reasons if it fails.
- The tick report includes `oldestDueSeconds`, and the GitHub heartbeat goes
  red when a due job has waited more than 15 minutes.
- A held sequence step (reply pending, or failed the pre-send check) goes
  back to the approval queue; approving it clears the hold.

### Outreach readiness: needs migration **0048**
- New mailboxes warm up: 10 sends on day one, +5 a day, up to the mailbox's
  limit, enforced in `claim_mailbox_send`. Existing mailboxes are unaffected.
- `check_mailbox_domain` reads MX, SPF, DMARC and DKIM daily for each
  connected mailbox. A domain with no MX or SPF sends no cold email.
- Sequence steps wait for an inbox read less than 30 minutes old, and for
  08:00–18:00 Monday–Friday in the recipient's country.
- Waiting sends use `messages.not_before` instead of failing, so they never
  exhaust their retries or block the send sweep.

### Spend and send races: needs migration **0050**
- A provider call reserves its credit in the same statement that checks the
  budget, so parallel lanes can no longer each spend the last credit.
- One message per recipient address is in flight at a time; a second one
  waits 15 minutes instead of sending alongside it.
- Every company, however it was added (by hand, import, scan, analyze) or
  restored, is queued for duplicate resolution and site profiling.
- A send that waits says why in the inbox ("Waiting to send", the reason,
  and the next try).

### Engine
- Failed model runs (refusals, truncations, rule violations) record the
  tokens and cost they were billed for.
- The scorer sees hiring and site evidence alongside research, and drafts
  can cite the company's recent hiring postings and site facts.
- Apollo's `email_not_unlocked@domain.com` placeholder is dropped in the
  adapter.
- A tick claims further batches while the queue keeps it busy (up to five
  of twelve); the Inngest route uses the same settings as the cron route.
- Model cost is priced at the model that answered, not the one routed.
- An address already verified is not sent to the verifier again.
- AI errors from the Anthropic SDK reach the screen as a sentence, not raw
  API text.
- A tick runs up to 4 jobs at once and claims 12 by default (was 1 and 5).
- Discovery queues `resolve_entity` for each new company; contact ranking
  queues `enrich_person` for the top two contacts without a verified address.
- Hourly and daily sweepers run once per period instead of every tick.
- `npm run migrate --workspace @huntloop/db` applies pending migrations with
  a ledger (`schema_migrations`); `.github/workflows/migrate.yml` runs it on
  merge when `DATABASE_URL` is set.

### Models
- Routes move to `claude-opus-5-5`, `claude-sonnet-5-5` and
  `claude-haiku-5-5`, with prices updated ($4/$20, $2/$10, $0.10/$0.50).
  Haiku now runs adaptive thinking; its two tasks get larger token budgets,
  and no server-side fallback is requested for it.

### Fixed
- An unscored opportunity shows no score, rather than 0, and sorts last.
- A demo company's page lists its opportunity and people, matching the
  company list.
- Adding a company that was removed restores it instead of failing with an
  error about a row nobody can see.
- Opportunities of a removed company no longer appear in the opportunity list.
- `/api/jobs/tick?limit=` accepts only 1–25.
- Removed the unused `createNamedWorkspace` action.
- The web test timeout is 90 s, for cold runs on Windows.

### Security
- Dependencies patched: `npm audit` reports 0 vulnerabilities (was 3 critical,
  4 high, 2 moderate). `next` 16.4.0. The previous version was inside the
  range of a critical remote-code-execution advisory in `next/og`, which the
  Open Graph card and the Apple touch icon use. Also `undici` 8.11.2,
  `sharp` 0.35.5, and `vitest` 4.1.11 for the test suites.
- `0046`: signed-in and anonymous sessions can no longer call `usage_limit`,
  which returned any workspace's plan limits to anyone holding its id.
- The anonymous-research IP hash no longer falls back to a salt published in
  the repository; without `PUBLIC_RESEARCH_SALT` it derives one from the
  deployment's Supabase secret.
- The 2026-10-11 security audit's thirteen leads are closed (`0047` for the
  database half). Seven of them had been reproduced locally first:
  - A workspace admin can no longer change its own plan, trial or deletion
    date directly. Deleting a workspace still goes through the owner-only
    flow.
  - Usage can no longer be inflated from a session: a member meters one AI
    run at a time, viewers meter nothing, and every other metric is the
    engine's. A single call used to be able to lock a workspace out until the
    month ended.
  - A record can no longer point at another workspace's record (an
    opportunity at another workspace's company, an enrollment at its
    opportunity, and 88 more references). The engine follows these links with
    no tenant filter, so a planted one leaked the other workspace's data.
  - Approving a join request from a removed owner brings them back as a
    member, not as an owner. Un-deleting an owner now needs an owner.
  - An admin's provider credit limit can only lower the plan's ceiling, not
    raise it.
  - Unsubscribe tokens moved to a table no signed-in role can read, so a
    viewer (or a removed member) can no longer use them to suppress contacts
    and stop sequences. Links already sent keep working, and opening one
    again records no second event.
  - Nobody, admins included, can change who wrote a logged note, call or
    meeting.
  - Mail headers: a line break in a subject, recipient or In-Reply-To can no
    longer add a header (such as a Bcc). Drafted, replied and edited subjects
    are one line, a recipient must be one valid address or the message is not
    sent, and an imported CSV cell that is not a valid address is not stored
    as one.
  - Pages and documents added to Memory reach the message writer as reference
    material, not as house style, which the writer ranks above its own rules.
  - `/discover` researches only the front page of the domain it caches under
    (never the visitor's own path, query or a `www.www.` host), and reserves
    each paid lookup before the model is called, so failed, concurrent and
    refreshed lookups count against the limits. Expired readings are now
    swept daily.
  - Accepting an invitation needs a confirmed email address.
  - PDFs added to Memory are measured before they are read: one whose
    compressed streams expand past 64 MB, a password-protected one, or one
    with more than 500 pages is refused with a message saying what to do.

### Changed
- The interface now follows the design reference boards (logo, colour, type
  and layout, components): pill badges in sentence case; FACT / INFERENCE /
  UNKNOWN chips; Hot / Warm / Watch / Ignore pills; score pills and rings that
  show an unmeasured score as "Unknown" or "?" rather than 0; stat cards with
  the label first and a named link ("Open inbox →"); a 5 px quota meter; the
  evidence list as a hairline-separated list with blue source links; empty
  states, notes and the armed "click again" button as drawn on the boards.
- Brand placements per the logo board: the app icon and favicon on the dark
  tile; a mark-only social card; the mark and wordmark in product emails, on
  the share report, the invitation page and the legal pages; the lockup
  centred on sign-in, onboarding and the domain-research page.

### Fixed
- Below 1440 px the Command Center scrolled sideways and pushed **Log touch**
  and **Draft** off-screen in the Needs-you rail.
- A Hot item in Needs you no longer reads "Hot HOT".
- Sortable table headers were in sentence case beside capitalised ones.

### Added (engineering)
- CI fails when a registered job has no producer (the three known ones are
  listed and must be removed when wired) and when
  `docs/spec/generated/schema-reference.md` no longer matches the migrations.
- `npm run test:security-leads --workspace @huntloop/db` (part of `npm test`)
  holds the database fixes from the 2026-10-11 security audit: each case
  asserts the attack is refused and the ordinary path still works. One case
  fails if a later migration adds a reference between tenant tables without
  the same-workspace check.

## [0.1.0] – 2026-10-08

The first versioned release. Everything below shipped after `14cf749` (the
last commit on `main` before it), and needs database migrations **0040–0045**,
which were applied to production on 2026-10-08.

**Daily loop (§16.3-L, `37ebb22`)**
- Opportunities: a product filter (`?product=`), "Also fits" chips linking the
  same company's opportunities under other profiles, and a **Stale** view with
  bulk **Archive** for opportunities found 60+ days ago, never contacted, with
  no recent trigger (only pre-contact rows are archived; nothing is taught to
  learning).
- Needs you: "Reached out today" against the daily share of the weekly goal;
  each reach-out item shows its why-now and who to reach (or "find one"), with
  inline **Log touch** and **Draft**.
- **Outreach log** (`/outreach/log`): every touch on every channel, filtered
  by period, channel, person and outcome; outcomes (replied / waiting / no
  response) derived from the activity ledger; one-click **Got a reply**.
- Product settings as cards (what it does, who it is for, open opportunities)
  and **Draft from a website** for a new product.
- Ask Huntloop: several saved conversations per person, an optional product
  focus per conversation, and a **What it can see** panel.
- Performance: **Me / Everyone** (role default), a product breakdown, and
  pipeline value from deal values people entered; a printable **Share
  report** (Performance and competitors, browser save-as-PDF).
- Pipeline cards: last touch, next step and when it is due, sequence
  progress, deal value; column value totals.
- Sources: the review backlog split by customer profile.

**Personal mode and the learning layer (§16.3-K, K0–K6)**
- Start from a task instead of company research (`/welcome/start`), personal
  workspaces, and Analyze `?url=&run=1`.
- **Settings → You**: what Huntloop was told and learned about how you work:
  correct, pause, forget, share, export; "Written with" on drafts and answers.
- Learning from edits, rejections, redrafts with a note, assistant
  corrections, score overrides and losses; style applies itself with undo,
  targeting is only proposed.
- Just-in-time questions on the dashboard, Inbox, Ask Huntloop and Analyze;
  "Your usual questions"; "Is it working?" measurement.

**Roadmap P3–P6 (`7c16a64`)**
- Competitors and their research; opportunity brief sections and deal value;
  notifications and digests.
- **Ask Huntloop**, the workspace assistant answering from the workspace's
  own records with citations.
- Several products and the company page; prospect demand themes; PDF/DOCX
  Memory ingest; learning over competitors and demand.

### Changed
- The production schema gate (`LATEST_TABLE`) now probes `user_questions`
  (0044) instead of `hubspot_connections` (0028), so a database missing
  0040–0045 no longer reads as complete.
- The workspace shell prints in full: chrome is hidden and the page flows
  normally on paper.
- COMMAND.md §10.2 described the pre-P5 single-product form; it now matches
  the product list.

### Fixed
- Personal (user-scoped) memories were readable and editable by every member,
  and included in workspace exports; they are now private to their subject
  (0044).
- Drafts ignored the sender's own preferences.
- The assistant presented a person's own memories to the model as team notes.
- A draft insert named a column that only exists after 0044, which would have
  failed every draft on an older database; it now retries without it.
- `erase_contact` failed for anyone with a manual activity (0042 trigger).
- The Memory end-to-end test still chose "user" scope, which left that screen
  in K2.

### Database
Apply in order; each is additive and the bundle runs as one transaction
(`npm run db:doctor -- --bundle`):
- `0040_brief_value_notifications.sql`: brief sections, deal value,
  notification preferences.
- `0041_workspace_assistant.sql`: workspace-scoped assistant conversations,
  citations and proposed actions.
- `0042_demand_intelligence.sql`: demand themes and signals.
- `0043_learning_competitors_demand.sql`: learning over competitors and
  demand.
- `0044_personal_learning.sql`: private personal memories, preference
  signals, questions, applied-memory tracking, personal export.
- `0045_assistant_conversations.sql`: several assistant conversations per
  person (drops 0041's one-per-person index) and `conversations.product_id`.

[Unreleased]: https://github.com/arpitcoding007-star/Huntloop/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/arpitcoding007-star/Huntloop/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/arpitcoding007-star/Huntloop/compare/14cf749...v0.1.0
