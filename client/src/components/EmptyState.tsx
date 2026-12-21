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
    paddingVertical: 36,
    paddingHorizontal: 15,
  },
  iconWrap: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: palette.emeraldDeep,
    marginBottom: 10,
  },
  title: {
    color: palette.gold,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  message: {
    color: palette.goldMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
});

export default EmptyState;
