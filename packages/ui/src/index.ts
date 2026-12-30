export { cn, cnOverride } from "./utils/cn";
export { Anchor } from "./utils/link";
export type { LinkComponent, LinkComponentProps } from "./utils/link";

export { Badge, StatusDot } from "./components/Badge";
export type { BadgeProps, BadgeVariant } from "./components/Badge";

export { Button } from "./components/Button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./components/Button";
export { IconButton } from "./components/IconButton";
export type { IconButtonProps } from "./components/IconButton";
export { ButtonGroup, SplitButton } from "./components/ButtonGroup";
export type { ButtonGroupProps, SplitButtonProps } from "./components/ButtonGroup";
export { ConfirmButton } from "./components/ConfirmButton";
export { ScrollRegion } from "./components/ScrollRegion";
export type { ConfirmButtonProps } from "./components/ConfirmButton";
export { Stepper } from "./components/Stepper";
export type { StepperProps } from "./components/Stepper";

export { Card, CardBody, CardHeader, SectionLabel } from "./components/Card";
export type { CardProps } from "./components/Card";

export { StatCard, StatGrid } from "./components/StatCard";
export type { StatCardProps, StatTone } from "./components/StatCard";

export { SCORE_DIMENSIONS, ScorePill } from "./components/ScorePill";
export type {
  ScoreDimension,
  ScoreDimensionLabel,
  ScoreFactor,
  ScorePillProps,
} from "./components/ScorePill";

/* ── Intelligence primitives (master context §7, §15, §52, §81) ─────────── */

export { PriorityBadge, PriorityWord } from "./components/PriorityBadge";
export type { Priority, PriorityBadgeProps } from "./components/PriorityBadge";

export { ClaimBadge } from "./components/ClaimBadge";
export type { ClaimBadgeProps, ClaimKind, Confidence } from "./components/ClaimBadge";

export { EvidenceList } from "./components/EvidenceList";
export type { EvidenceItem, EvidenceListProps } from "./components/EvidenceList";

export { CompanyMark } from "./components/CompanyMark";
export { EvidenceBar, evidenceWords, type EvidenceCounts } from "./components/EvidenceBar";
export { Freshness, elapsedLabel, freshnessBand } from "./components/Freshness";
export type { FreshnessBand, FreshnessProps } from "./components/Freshness";

export { HoverPanel } from "./components/HoverPanel";
export type { HoverPanelProps } from "./components/HoverPanel";

/* ── Every UI state (spec Part 25) ──────────────────────────────────────── */

export {
  Confirmed,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PermissionDenied,
  RateLimited,
} from "./components/States";
export type {
  ConfirmedProps,
  EmptyStateProps,
  ErrorStateProps,
  LoadingSkeletonProps,
  PermissionDeniedProps,
  RateLimitedProps,
} from "./components/States";

export { Well } from "./components/Well";
export type { WellProps, WellTone } from "./components/Well";
export { Note } from "./components/Note";
export type { NoteProps, NoteTone } from "./components/Note";

export { DataTable } from "./components/DataTable";
export type { Column, DataTableProps } from "./components/DataTable";

export { Figure, Figures } from "./components/Figures";
export { SegmentedNav } from "./components/SegmentedNav";
export type { SegmentedNavItem, SegmentedNavProps } from "./components/SegmentedNav";

export { FilterBar } from "./components/FilterBar";
export type { FilterBarProps, FilterScope } from "./components/FilterBar";

export { QuotaBar, QuotaBarGroup } from "./components/QuotaBar";
export type { QuotaBarProps } from "./components/QuotaBar";

export { BreakdownList } from "./components/BreakdownList";
export type { BreakdownItem, BreakdownListProps } from "./components/BreakdownList";


export {
  Sidebar,
  SidebarCollapseButton,
  SidebarQuota,
  sectionHasPanel,
} from "./components/Sidebar";
export type { CountTone, NavItem, NavSection, SidebarProps } from "./components/Sidebar";

export { ScoreSlab } from "./components/ScoreSlab";
export type { ScoreSlabProps, ScoreSlabSize } from "./components/ScoreSlab";
export { ScoreRing, SCORE_RING_THRESHOLD } from "./components/ScoreRing";
export type { ScoreRingProps, ScoreRingSize, ScoreRingTone } from "./components/ScoreRing";

export { JumpTo, parseQuery } from "./components/JumpTo";
export type { JumpScope, JumpToGroup, JumpToItem, JumpToProps } from "./components/JumpTo";

export { AssistantIcon } from "./components/AssistantIcon";
export { BrandMark } from "./components/BrandMark";
export { useShortcutLabel } from "./utils/shortcut";
export { useLiquidThumb } from "./utils/liquid";

export { Breadcrumbs, middleTruncate } from "./components/Breadcrumbs";
export { PageHeader, PageToolbar } from "./components/PageHeader";
export { Tooltip } from "./components/Tooltip";
export { FilterFold } from "./components/FilterFold";
export { List, ListRow } from "./components/ListRow";
export type { ListRowProps } from "./components/ListRow";
export { Tabs } from "./components/Tabs";
export type { TabItem, TabsProps } from "./components/Tabs";
export type { FilterFoldProps } from "./components/FilterFold";
export type { TooltipProps } from "./components/Tooltip";
export type { PageHeaderProps, PageToolbarProps } from "./components/PageHeader";
export type { BreadcrumbItem, BreadcrumbsProps } from "./components/Breadcrumbs";
export { Avatar, isAvatarSrc, TopBar, TopBarSearch, SidebarSearch } from "./components/TopBar";
export type { TopBarProps, TopBarSide } from "./components/TopBar";

/* ── Overlays and feedback ──────────────────────────────────────────────
   Modals, menus and toasts: the three surfaces the system asserted in its
   own docs and never had, so every screen that needed one either invented
   it inline or did without. */

export { Modal } from "./components/Modal";
export type { ModalProps, ModalSize } from "./components/Modal";

export { Menu } from "./components/Menu";
export type { MenuChoice, MenuItem, MenuProps } from "./components/Menu";

/* ── Phone (design/mobile/PLAN.md) ───────────────────────────────────── */

export { Sheet, SheetRow } from "./components/Sheet";
export type { SheetProps } from "./components/Sheet";
export { Dock, DockSpacer } from "./components/Dock";
export type { DockAction, DockProps, DockTab } from "./components/Dock";
export { SwipeRow } from "./components/SwipeRow";
export type { SwipeAction, SwipeRowProps } from "./components/SwipeRow";
export { GestureItem, SwipeRail, useRowGestures, ROW_ACTION_TONE } from "./components/RowGestures";
export type { RowAction } from "./components/RowGestures";
export { Pager } from "./components/Pager";
export type { PagerPage, PagerProps } from "./components/Pager";
export { ActionBar } from "./components/ActionBar";
export { Composer } from "./components/Composer";
export type { ComposerProps } from "./components/Composer";
export { PullToRefresh } from "./components/PullToRefresh";
export {
  PHONE_QUERY,
  SHELL_QUERY,
  haptic,
  isPhone,
  useBottomClaimed,
  useHideOnScroll,
  useKeyboardInset,
  useKeyboardOpen,
  useMedia,
} from "./utils/phone";
export { useInputModality } from "./utils/modality";

export { ToastProvider, useToast } from "./components/Toast";
export type { ToastOptions, ToastTone } from "./components/Toast";

export { THEME_OPTIONS, ThemeCycleButton, ThemeToggle, useThemeChoice, useThemePreference } from "./components/ThemeToggle";
export type { ThemePreference } from "./components/ThemeToggle";
export { VISION_OPTIONS, useVisionPreference } from "./components/VisionPreference";
export type { VisionPreference } from "./components/VisionPreference";

/* ── Form primitives ────────────────────────────────────────────────────── */

export {
  Field,
  FormMessage,
  Input,
  ListInput,
  Select,
  Textarea,
  joinList,
  splitList,
} from "./components/Form";
export type { FieldProps } from "./components/Form";

/* ── Charts (docs/architecture/design-system.md, "Charts") ──────────────── */
export * from "./components/charts";
