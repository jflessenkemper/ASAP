import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

const JobsTab = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Available Jobs</Text>
      <Text style={styles.placeholder}>Job listings will appear here soon.</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    marginHorizontal: 16,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONTS.bold,
    fontSize: 18,
    marginBottom: 8,
  },
  placeholder: {
    color: COLORS.text,
    fontFamily: FONTS.regular,
    textAlign: 'center',
    paddingVertical: 20,
  },
});

export default JobsTab;
