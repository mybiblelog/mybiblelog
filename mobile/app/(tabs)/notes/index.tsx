import type { PassageNote } from "@mybiblelog/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import {
  AnimatedList,
  Button,
  EmptyState,
  ErrorState,
  NoteCard,
  OfflineNotesView,
  Screen,
  ScreenHeader,
  Spinner,
  Text,
  useNoteOverlays,
} from "@/src/components";
import { radius, spacing, useTheme } from "@/src/design";
import { useT } from "@/src/i18n/LocaleProvider";
import { translateApiErrorCode } from "@/src/i18n/translateApiError";
import { useIsUnauthenticated } from "@/src/stores/auth";
import { useConnectionStatus } from "@/src/stores/connectivity";
import {
  notesActions,
  selectHasAppliedViewOptions,
  useNotesHasAppliedOptions,
  useNotesState,
  useNotesStore,
} from "@/src/stores/passageNotes";
import { tagActions } from "@/src/stores/passageNoteTags";

const Separator = () => <View style={styles.separator} />;

export default function Notes() {
  const t = useT();
  const { colors } = useTheme();
  const state = useNotesState();
  const hasAppliedOptions = useNotesHasAppliedOptions();
  const { openAdd, openMenu, openQuery, overlays } = useNoteOverlays();
  const [refreshing, setRefreshing] = useState(false);
  const isUnauthenticated = useIsUnauthenticated();
  const status = useConnectionStatus();
  // When we can't reach the API (logged out, offline, or the server is down),
  // swap to the on-device local notes surface. `useIsUnauthenticated()` is false
  // while auth is still loading, so this doesn't flash the local view on
  // startup; likewise `unknown` keeps the online view until we know better.
  const showLocalView =
    isUnauthenticated || status === "device-offline" || status === "server-unreachable";

  useEffect(() => {
    if (useNotesStore.getState().state.status === "idle") {
      void notesActions.loadFirstPage();
    }
    void tagActions.loadTags();
  }, []);

  // Tab screens stay mounted, so clear any applied view options when the user
  // leaves the tab. Deep links (openNotesForRange) set their filter after this
  // blur cleanup has already run, so they are unaffected.
  useFocusEffect(
    useCallback(() => {
      return () => {
        if (selectHasAppliedViewOptions(useNotesStore.getState().query)) {
          void notesActions.resetQuery();
        }
      };
    }, [])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.all([notesActions.loadFirstPage(), tagActions.loadTags()]).finally(() =>
      setRefreshing(false)
    );
  }, []);

  // Every branch below renders `overlays` second in a fragment. Moving it would
  // remount the note editor when the list reloads, discarding an open draft.
  if (showLocalView) {
    return (
      <>
        <OfflineNotesView />
        {overlays}
      </>
    );
  }

  const header = (
    <ScreenHeader
      title={t("notes_title")}
      style={styles.header}
      right={
        <>
          <Button
            label={t("tags_title")}
            testID="notes.tags"
            variant="secondary"
            rightIcon="chevron-forward"
            onPress={() => router.push("/(tabs)/notes/tags")}
          />
          <Button label={t("notes_new")} testID="notes.new" leftIcon="add" onPress={openAdd} />
        </>
      }
    />
  );

  const queryBar = (
    <View style={styles.queryBar}>
      <View style={styles.queryButtonWrap}>
        <Button
          label={t("query_open")}
          testID="notes.query"
          variant="secondary"
          size="sm"
          leftIcon="options-outline"
          onPress={openQuery}
        />
        {hasAppliedOptions ? (
          <View style={[styles.appliedDot, { backgroundColor: colors.primary }]} />
        ) : null}
      </View>
      {hasAppliedOptions ? (
        <Button
          label={t("query_reset")}
          testID="notes.reset"
          variant="ghost"
          size="sm"
          onPress={() => void notesActions.resetQuery()}
        />
      ) : null}
    </View>
  );

  if (state.status === "idle" || state.status === "loading") {
    return (
      <>
        <Screen padded>
          {header}
          {queryBar}
          <View style={styles.loadingContainer}>
            <Spinner />
            <Text variant="body" color="mutedText">
              {t("notes_loading")}
            </Text>
          </View>
        </Screen>
        {overlays}
      </>
    );
  }

  if (state.status === "error") {
    return (
      <>
        <Screen padded>
          {header}
          {queryBar}
          <ErrorState
            title={t("notes_error_title")}
            text={translateApiErrorCode(t, state.code)}
            retryLabel={t("retry")}
            onRetry={() => void notesActions.loadFirstPage()}
          />
        </Screen>
        {overlays}
      </>
    );
  }

  const { notes, totalSize, isFetchingMore } = state;

  return (
    <>
      <Screen padded testID="screen.notes">
        {header}
        {queryBar}

        <Text variant="caption" color="mutedText" style={styles.summary}>
          {t("notes_showing_count", { count: String(notes.length), total: String(totalSize) })}
        </Text>

        <AnimatedList
          data={notes}
          animateItemLayout={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={[
            styles.listContent,
            notes.length === 0 && styles.listContentEmpty,
          ]}
          keyExtractor={(item: PassageNote) => item.id}
          renderItem={({ item }) => <NoteCard note={item} onPressMenu={openMenu} />}
          ItemSeparatorComponent={Separator}
          onEndReachedThreshold={0.4}
          onEndReached={() => void notesActions.loadMore()}
          ListFooterComponent={
            isFetchingMore ? <Spinner size="large" style={styles.footerSpinner} /> : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title={t("notes_empty_title")}
              text={t("notes_empty_text")}
              ctaLabel={t("notes_new")}
              onPressCta={openAdd}
            />
          }
        />
      </Screen>
      {overlays}
    </>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.sm },
  queryBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  queryButtonWrap: { position: "relative" },
  appliedDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: radius.pill,
  },
  summary: { marginBottom: spacing.xs },
  listContent: { paddingBottom: spacing.listBottom },
  listContentEmpty: { flexGrow: 1 },
  separator: { height: spacing.sm },
  footerSpinner: { alignItems: "center", paddingVertical: spacing.lg },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.pageGutter,
  },
});
