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
    <Ionicons name="search" color={palette.goldMuted} size={17} />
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
    minHeight: 41,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.emeraldDeep,
    paddingHorizontal: 10,
  },
  input: {
    flex: 1,
    color: palette.cream,
    fontSize: 14,
    minHeight: 40,
  },
});

export default SearchBar;
