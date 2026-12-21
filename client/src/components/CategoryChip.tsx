import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { palette } from '../theme/palette';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
};

const CategoryChip = ({ label, selected = false, onPress }: Props) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={{ selected }}
    style={[styles.chip, selected && styles.selectedChip]}
  >
    <Text style={[styles.label, selected && styles.selectedLabel]} numberOfLines={1}>
      {label}
    </Text>
  </Pressable>
);

const styles = StyleSheet.create({
  chip: {
    minHeight: 33,
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.emeraldDeep,
    paddingHorizontal: 10,
  },
  selectedChip: {
    borderColor: palette.gold,
    backgroundColor: palette.emerald,
  },
  label: {
    color: palette.cream,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedLabel: {
    color: palette.gold,
  },
});

export default CategoryChip;
