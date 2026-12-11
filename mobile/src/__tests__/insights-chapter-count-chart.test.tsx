import { Bible } from "@mybiblelog/shared";
import dayjs from "dayjs";
import { fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { ChapterCountChart } from "@/src/components/organisms/ChapterCountChart";

const today = dayjs().format("YYYY-MM-DD");
const yesterday = dayjs().subtract(1, "day").format("YYYY-MM-DD");

const entries = [
  // Genesis 1–2 in full today, plus half of Genesis 3 (not counted).
  {
    date: today,
    startVerseId: Bible.makeVerseId(1, 1, 1),
    endVerseId: Bible.makeVerseId(1, 3, 10),
  },
  // Psalm 23 in full yesterday.
  {
    date: yesterday,
    startVerseId: Bible.makeVerseId(19, 23, 1),
    endVerseId: Bible.makeVerseId(19, 23, 6),
  },
];

const weekStartedToday = dayjs().day() === 0;

describe("ChapterCountChart", () => {
  it("shows today's and this week's whole-chapter totals", async () => {
    const { getByTestId } = await renderWithProviders(<ChapterCountChart entries={entries} />);
    expect(getByTestId("insights.chapters-today")).toHaveTextContent(/^2/);
    expect(getByTestId("insights.chapters-this-week")).toHaveTextContent(
      weekStartedToday ? /^2/ : /^3/
    );
    expect(getByTestId("insights.chapters-average")).toHaveTextContent(/0\.1.*30 days/);
    expect(getByTestId("insights.chapters-selected")).toHaveTextContent(/^2 chapters — /);
  });

  it("renders one bar per day and shows a tapped day's count", async () => {
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <ChapterCountChart entries={entries} />
    );
    expect(getByTestId("insights.chapters-chart")).toBeTruthy();
    expect(getByTestId("insights.chapters-bar-29")).toBeTruthy();
    expect(queryByTestId("insights.chapters-bar-30")).toBeNull();
    await fireEvent.press(getByTestId("insights.chapters-hit-28"));
    expect(getByTestId("insights.chapters-selected")).toHaveTextContent(/^1 chapter — /);
    await fireEvent.press(getByTestId("insights.chapters-hit-0"));
    expect(getByTestId("insights.chapters-selected")).toHaveTextContent(/^0 chapters — /);
  });

  it("switches to the weekly view", async () => {
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <ChapterCountChart entries={entries} />
    );
    await fireEvent.press(getByTestId("insights.chapters-view-weekly"));
    expect(getByTestId("insights.chapters-bar-11")).toBeTruthy();
    expect(queryByTestId("insights.chapters-bar-12")).toBeNull();
    expect(getByTestId("insights.chapters-selected")).toHaveTextContent(/Week of/);
    expect(getByTestId("insights.chapters-average")).toHaveTextContent(/12 weeks/);
  });
});
