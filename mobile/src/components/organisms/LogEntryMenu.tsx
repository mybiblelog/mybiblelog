import { LOG_ENTRY_ACTION_KINDS, type LogEntryActionKind } from "@mybiblelog/shared";
import type { TranslationKey } from "@/src/i18n";
import { useT } from "@/src/i18n/LocaleProvider";
import { MenuSheet, type MenuAction } from "./MenuSheet";

const ITEMS: Record<LogEntryActionKind, { label: TranslationKey; icon: MenuAction["icon"] }> = {
  openBible: { label: "menu_open_in_bible", icon: "book-outline" },
  continueReading: { label: "menu_continue_reading", icon: "arrow-forward-outline" },
  takeNote: { label: "menu_take_note", icon: "create-outline" },
  viewNotes: { label: "menu_view_notes", icon: "list-outline" },
  edit: { label: "menu_edit", icon: "pencil-outline" },
  delete: { label: "menu_delete", icon: "trash-outline" },
};

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  onOpenInBible?: () => void;
  /** Omitted when there is no following passage (final verse of Revelation). */
  onContinueReading?: () => void;
  onTakeNote: () => void;
  onViewNotes: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** Context menu for a single log entry (open in Bible / continue reading / take note / view notes / edit / delete). */
export function LogEntryMenu({
  visible,
  onClose,
  title,
  onOpenInBible,
  onContinueReading,
  onTakeNote,
  onViewNotes,
  onEdit,
  onDelete,
}: Props) {
  const t = useT();
  // Shared order (the same list web shows); a handler left undefined drops
  // its item, so the caller decides whether "continue reading" applies.
  const handlers: Record<LogEntryActionKind, (() => void) | undefined> = {
    openBible: onOpenInBible,
    continueReading: onContinueReading,
    takeNote: onTakeNote,
    viewNotes: onViewNotes,
    edit: onEdit,
    delete: onDelete,
  };
  const actions: MenuAction[] = [];
  for (const kind of LOG_ENTRY_ACTION_KINDS) {
    const onPress = handlers[kind];
    if (onPress) actions.push({ ...ITEMS[kind], label: t(ITEMS[kind].label), onPress });
  }

  return (
    <MenuSheet
      visible={visible}
      onClose={onClose}
      title={title}
      actions={actions}
      cancelLabel={t("cancel")}
    />
  );
}
