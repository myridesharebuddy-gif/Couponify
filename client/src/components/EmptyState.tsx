import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { palette } from '../theme/palette';

type Props = {
  title: string;
  message: string;
  icon?: string;
};

const EmptyState = ({ title, message, icon = 'ticket-outline' }: Props) => (
  <View style={styles.container}>
    <View style={styles.iconWrap}>
      <Ionicons name={icon as React.ComponentProps<typeof Ionicons>['name']} size={30} color={palette.gold} />
    </View>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.message}>{message}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  iconWrap: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 29,
    backgroundColor: palette.emeraldDeep,
    marginBottom: 14,
  },
  title: {
    color: palette.gold,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  message: {
    color: palette.goldMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
});

export default EmptyState;
