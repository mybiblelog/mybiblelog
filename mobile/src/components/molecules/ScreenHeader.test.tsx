import { Text } from "react-native";
import { ScreenHeader } from "./ScreenHeader";
import { typography } from "@/src/design";
import { fireEvent, renderWithProviders, screen } from "@/src/test-utils/renderWithProviders";

describe("ScreenHeader", () => {
  it("renders the title with the single screen-title type style", async () => {
    await renderWithProviders(<ScreenHeader title="Appearance" />);
    const title = screen.getByText("Appearance");
    const flat = Object.assign({}, ...[title.props.style].flat(Infinity).filter(Boolean));
    expect(flat.fontSize).toBe(typography.title.fontSize);
  });

  it("renders a subtitle when given one", async () => {
    await renderWithProviders(<ScreenHeader title="Today" subtitle="August 8, 2026" />);
    expect(screen.getByText("August 8, 2026")).toBeTruthy();
  });

  it("omits the back chevron by default", async () => {
    await renderWithProviders(<ScreenHeader title="Settings" />);
    expect(screen.queryByTestId("screen-header.back")).toBeNull();
  });

  it("calls onBack when the back chevron is pressed", async () => {
    const onBack = jest.fn();
    await renderWithProviders(<ScreenHeader title="Account" back onBack={onBack} />);
    await fireEvent.press(screen.getByTestId("screen-header.back"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("renders trailing actions", async () => {
    await renderWithProviders(<ScreenHeader title="Notes" right={<Text>New</Text>} />);
    expect(screen.getByText("New")).toBeTruthy();
  });

  it("leaves the title non-interactive by default", async () => {
    await renderWithProviders(<ScreenHeader title="Calendar" />);
    expect(screen.queryByTestId("screen-header.title")).toBeNull();
  });

  it("makes the eyebrow+title block a button when onPressTitle is given", async () => {
    const onPressTitle = jest.fn();
    await renderWithProviders(
      <ScreenHeader
        eyebrow="2026"
        title="December"
        onPressTitle={onPressTitle}
        titleAccessibilityLabel="December 2026. Choose another month"
      />
    );
    const button = screen.getByTestId("screen-header.title");
    expect(button.props.accessibilityLabel).toBe("December 2026. Choose another month");
    expect(screen.getByText("2026")).toBeTruthy();
    expect(screen.getByText("December")).toBeTruthy();
    await fireEvent.press(button);
    expect(onPressTitle).toHaveBeenCalledTimes(1);
  });
});
