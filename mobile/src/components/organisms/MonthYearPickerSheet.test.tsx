import { MonthYearPickerSheet } from "./MonthYearPickerSheet";
import { fireEvent, renderWithProviders, screen } from "@/src/test-utils/renderWithProviders";

const bounds = { minYear: 2010, maxYear: 2026, maxMonth: 5 };

const renderSheet = (props: Partial<{ year: number; month: number }> = {}) => {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  return renderWithProviders(
    <MonthYearPickerSheet
      visible
      year={2026}
      month={5}
      bounds={bounds}
      onSelect={onSelect}
      onClose={onClose}
      {...props}
    />
  ).then(() => ({ onSelect, onClose }));
};

const isDisabled = (testID: string) =>
  screen.getByTestId(testID).props.accessibilityState?.disabled === true;

describe("MonthYearPickerSheet", () => {
  it("shows the shown year's months with the shown month selected", async () => {
    await renderSheet({ year: 2024, month: 3 });
    expect(screen.getByText("2024")).toBeTruthy();
    expect(screen.getByText("Jan")).toBeTruthy();
    expect(
      screen.getByTestId("calendar.month-picker.month.2024-03").props.accessibilityState.selected
    ).toBe(true);
  });

  it("disables months after the current month and the next-year step", async () => {
    await renderSheet();
    expect(isDisabled("calendar.month-picker.month.2026-05")).toBe(false);
    expect(isDisabled("calendar.month-picker.month.2026-06")).toBe(true);
    expect(isDisabled("calendar.month-picker.next")).toBe(true);
  });

  it("steps back a year and reports the picked month", async () => {
    const { onSelect } = await renderSheet();
    await fireEvent.press(screen.getByTestId("calendar.month-picker.prev"));
    await fireEvent.press(screen.getByTestId("calendar.month-picker.month.2025-11"));
    expect(onSelect).toHaveBeenCalledWith(2025, 11);
  });

  it("pages back through the year grid to a year far in the past", async () => {
    const { onSelect } = await renderSheet();
    await fireEvent.press(screen.getByTestId("calendar.month-picker.year-toggle"));
    expect(screen.getByTestId("calendar.month-picker.year-range").props.children.join("")).toBe(
      "2015–2026"
    );

    await fireEvent.press(screen.getByTestId("calendar.month-picker.prev"));
    expect(isDisabled("calendar.month-picker.year.2009")).toBe(true);
    expect(isDisabled("calendar.month-picker.prev")).toBe(true);

    await fireEvent.press(screen.getByTestId("calendar.month-picker.year.2012"));
    await fireEvent.press(screen.getByTestId("calendar.month-picker.month.2012-07"));
    expect(onSelect).toHaveBeenCalledWith(2012, 7);
  });
});
