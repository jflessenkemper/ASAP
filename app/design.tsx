
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const DesignSpecScreen = () => {
  const [isEnabled, setIsEnabled] = React.useState(false);
  const toggleSwitch = () => setIsEnabled(previousState => !previousState);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>
        <View style={styles.section}>
          <Text style={styles.h1}>Design System</Text>
          <Text style={styles.p}>A showcase of UI components styled with dark glassmorphism.</Text>
        </View>

        {/* Headings */}
        <View style={styles.section}>
          <Text style={styles.h2}>Typography</Text>
          <Text style={styles.h1}>Heading 1</Text>
          <Text style={styles.h2}>Heading 2</Text>
          <Text style={styles.h3}>Heading 3</Text>
          <Text style={styles.h4}>Heading 4</Text>
          <Text style={styles.h5}>Heading 5</Text>
          <Text style={styles.h6}>Heading 6</Text>
          <Text style={styles.p}>This is a paragraph. It contains standard body text to see how it renders. The quick brown fox jumps over the lazy dog.</Text>
        </View>

        {/* Buttons */}
        <View style={styles.section}>
          <Text style={styles.h2}>Buttons</Text>
          <Pressable style={[styles.button, styles.buttonPrimary]}>
            <Text style={styles.buttonText}>Primary Button</Text>
          </Pressable>
          <Pressable style={[styles.button, styles.buttonSecondary]}>
            <Text style={styles.buttonText}>Secondary Button</Text>
          </Pressable>
          <Pressable style={[styles.button, styles.buttonDisabled]} disabled>
            <Text style={styles.buttonText}>Disabled Button</Text>
          </Pressable>
        </View>

        {/* Inputs & Forms */}
        <View style={styles.section}>
          <Text style={styles.h2}>Forms & Inputs</Text>
          <TextInput
            style={styles.input}
            placeholder="Text Input"
            placeholderTextColor="#999"
          />
          <TextInput
            style={styles.input}
            placeholder="Password Input"
            placeholderTextColor="#999"
            secureTextEntry
          />
          <View style={styles.switchContainer}>
            <Text style={styles.p}>Toggle Switch</Text>
            <Switch
              trackColor={{ false: "#767577", true: "#81b0ff" }}
              thumbColor={isEnabled ? "#f5dd4b" : "#f4f3f4"}
              ios_backgroundColor="#3e3e3e"
              onValueChange={toggleSwitch}
              value={isEnabled}
            />
          </View>
        </View>

        {/* Card */}
        <View style={styles.section}>
          <Text style={styles.h2}>Card</Text>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Card Title</Text>
            <Text style={styles.p}>This is the content of the card. It's a glassmorphic container for showcasing information.</Text>
          </View>
        </View>

        {/* Alert */}
        <View style={styles.section}>
          <Text style={styles.h2}>Alert</Text>
          <View style={styles.alert}>
            <Text style={styles.p}>This is an alert message!</Text>
          </View>
        </View>

        {/* Badge */}
        <View style={styles.section}>
            <Text style={styles.h2}>Badges</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={[styles.badge, styles.badgePrimary]}><Text style={styles.badgeText}>Primary</Text></View>
                <View style={[styles.badge, styles.badgeSuccess]}><Text style={styles.badgeText}>Success</Text></View>
                <View style={[styles.badge, styles.badgeWarning]}><Text style={styles.badgeText}>Warning</Text></View>
            </View>
        </View>
        
        {/* Progress Bar */}
        <View style={styles.section}>
            <Text style={styles.h2}>Progress Bar</Text>
            <View style={styles.progressBarContainer}>
                <View style={styles.progressBarFill}></View>
            </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const glassmorphism = {
  backgroundColor: 'rgba(255, 255, 255, 0.1)',
  borderRadius: 12,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.2)',
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#1a1a1a',
  },
  section: {
    marginBottom: 30,
  },
  h1: { fontSize: 32, fontWeight: 'bold', color: '#fff', marginBottom: 10 },
  h2: { fontSize: 24, fontWeight: 'bold', color: '#ddd', marginBottom: 10, marginTop: 10, borderBottomColor: '#444', borderBottomWidth: 1, paddingBottom: 5 },
  h3: { fontSize: 20, fontWeight: 'bold', color: '#ccc', marginBottom: 8 },
  h4: { fontSize: 18, fontWeight: 'bold', color: '#bbb', marginBottom: 6 },
  h5: { fontSize: 16, fontWeight: 'bold', color: '#aaa', marginBottom: 4 },
  h6: { fontSize: 14, fontWeight: 'bold', color: '#999', marginBottom: 2 },
  p: { fontSize: 16, color: '#ccc', lineHeight: 24 },
  button: {
    ...glassmorphism,
    paddingVertical: 12,
    paddingHorizontal: 25,
    marginVertical: 5,
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: 'rgba(0, 122, 255, 0.3)',
    borderColor: 'rgba(0, 122, 255, 0.5)',
  },
  buttonSecondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  buttonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  input: {
    ...glassmorphism,
    height: 50,
    paddingHorizontal: 15,
    marginVertical: 5,
    color: '#fff',
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    ...glassmorphism,
    padding: 15,
  },
  card: {
    ...glassmorphism,
    padding: 20,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
  },
  alert: {
    ...glassmorphism,
    padding: 15,
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderColor: 'rgba(255, 59, 48, 0.4)',
  },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  badgePrimary: {
    backgroundColor: 'rgba(0, 122, 255, 0.7)',
  },
  badgeSuccess: {
      backgroundColor: 'rgba(52, 199, 89, 0.7)',
  },
  badgeWarning: {
      backgroundColor: 'rgba(255, 149, 0, 0.7)',
  },
  progressBarContainer: {
      height: 10,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderRadius: 5,
      overflow: 'hidden',
  },
  progressBarFill: {
      height: '100%',
      width: '60%',
      backgroundColor: '#007AFF',
      borderRadius: 5,
  },
});

export default DesignSpecScreen;
