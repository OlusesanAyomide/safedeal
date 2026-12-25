import Ionicons from "@expo/vector-icons/Ionicons";
import { type ComponentProps, useState } from "react";
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export interface AuthInputProps extends TextInputProps {
  icon: IoniconName;
  isPassword?: boolean;
  error?: string;
}

export function AuthInput({
  icon,
  isPassword = false,
  error,
  style,
  ...rest
}: AuthInputProps) {
  const theme = useTheme();
  const [isHidden, setIsHidden] = useState(isPassword);

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.pill,
          {
            backgroundColor: theme.background,
            borderColor: error ? theme.danger : theme.backgroundSelected,
          },
        ]}>
        <Ionicons color={theme.textSecondary} name={icon} size={18} />
        <TextInput
          placeholderTextColor={theme.textSecondary}
          secureTextEntry={isPassword ? isHidden : false}
          style={[styles.input, { color: theme.text }, style]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            accessibilityLabel={isHidden ? "Show password" : "Hide password"}
            hitSlop={8}
            onPress={() => setIsHidden((prev) => !prev)}>
            <Ionicons
              color={theme.textSecondary}
              name={isHidden ? "eye-off-outline" : "eye-outline"}
              size={18}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <ThemedText style={[styles.errorText, { color: theme.danger }]} type="small">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.half + 2,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    gap: Spacing.two + 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  errorText: {
    paddingLeft: Spacing.three,
    fontSize: 12,
    lineHeight: 16,
  },
});
