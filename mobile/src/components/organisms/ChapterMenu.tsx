import { useT } from "@/src/i18n/LocaleProvider";
import { MenuSheet } from "./MenuSheet";

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  onRead: () => void;
  onOpenInBible: () => void;
  onLogReading: () => void;
  onTakeNote: () => void;
  onViewNotes: () => void;
};

/** Action menu for a Bible chapter (web `ChapterReport` context menu). */
export function ChapterMenu({
  visible,
  onClose,
  title,
  onRead,
  onOpenInBible,
  onLogReading,
  onTakeNote,
  onViewNotes,
}: Props) {
  const t = useT();
  return (
    <MenuSheet
      visible={visible}
      onClose={onClose}
      title={title}
      cancelLabel={t("cancel")}
      actions={[
        {
          label: t("menu_read"),
          icon: "reader-outline",
          onPress: onRead,
          testID: "chapter-menu.read",
        },
        { label: t("menu_open_in_bible"), icon: "book-outline", onPress: onOpenInBible },
        { label: t("menu_log_reading"), icon: "add-circle-outline", onPress: onLogReading },
        { label: t("menu_take_note"), icon: "create-outline", onPress: onTakeNote },
        { label: t("menu_view_notes"), icon: "list-outline", onPress: onViewNotes },
      ]}
    />
  );
}
