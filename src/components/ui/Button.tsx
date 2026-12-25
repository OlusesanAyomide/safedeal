import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger" | "dangerText" | "ghost";

export interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: ButtonVariant;
  isLoading?: boolean;
}

export function Button({
  label,
  variant = "primary",
  isLoading = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = Boolean(disabled || isLoading);

  const backgroundColor =
    variant === "danger"
      ? theme.danger
      : variant === "secondary"
        ? theme.backgroundElement
        : variant === "outline" || variant === "ghost" || variant === "dangerText"
          ? "transparent"
          : theme.primary;

  const textColor =
    variant === "danger"
      ? "#FFFFFF"
      : variant === "secondary"
        ? theme.text
        : variant === "outline" || variant === "ghost"
          ? theme.primary
          : variant === "dangerText"
            ? theme.danger
            : theme.primaryText;

  const borderStyle =
    variant === "outline" ? { borderWidth: 1.5, borderColor: theme.primary } : undefined;

  return (
    <Pressable
      disabled={isDisabled}
      style={(state) => [
        styles.button,
        { backgroundColor, opacity: isDisabled ? 0.55 : state.pressed ? 0.85 : 1 },
        borderStyle,
        typeof style === "function" ? style(state) : style,
      ]}
      {...rest}>
      {isLoading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <ThemedText type="smallBold" style={{ color: textColor }}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: "center",
    justifyContent: "center",
  },
});
