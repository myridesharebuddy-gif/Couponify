import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TextInput, View } from 'react-native';
import { palette } from '../theme/palette';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
};

const SearchBar = ({ value, onChangeText, placeholder = 'Search coupons' }: Props) => (
  <View style={styles.container}>
    <Ionicons name="search" color={palette.goldMuted} size={20} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={palette.goldMuted}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      style={styles.input}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.emeraldDeep,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    color: palette.cream,
    fontSize: 16,
    minHeight: 46,
  },
});

export default SearchBar;
