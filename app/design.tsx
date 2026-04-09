
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, Switch, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome5 } from '@expo/vector-icons';

const GlassmorphicCard = ({ children }) => (
  <View style={styles.glassmorphicCard}>
    {children}
  </View>
);

const DesignSpecScreen = () => {
  const [isEnabled, setIsEnabled] = React.useState(false);
  const toggleSwitch = () => setIsEnabled(previousState => !previousState);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        <Text style={styles.h1}>ASAP Design System</Text>
        <Text style={styles.p}>A live showcase of our UI components, styled with a dark glassmorphism theme.</Text>

        <Text style={styles.h2}>Typography</Text>
        <GlassmorphicCard>
          <Text style={styles.h1}>Heading 1</Text>
          <Text style={styles.h2}>Heading 2</Text>
          <Text style={styles.h3}>Heading 3</Text>
          <Text style={styles.h4}>Heading 4</Text>
          <Text style={styles.h5}>Heading 5</Text>
          <Text style={styles.h6}>Heading 6</Text>
          <Text style={styles.p}>This is a paragraph of body text. It's the standard font size and weight for descriptions and content.</Text>
        </GlassmorphicCard>

        <Text style={styles.h2}>Buttons</Text>
        <GlassmorphicCard>
          <Pressable style={[styles.button, styles.buttonPrimary]}>
            <Text style={[styles.buttonText, styles.buttonPrimaryText]}>Primary Button</Text>
          </Pressable>
          <Pressable style={[styles.button, styles.buttonSecondary]}>
            <Text style={[styles.buttonText, styles.buttonSecondaryText]}>Secondary Button</Text>
          </Pressable>
        </GlassmorphicCard>
        
        <Text style={styles.h2}>Forms</Text>
        <GlassmorphicCard>
          <TextInput
            style={styles.textInput}
            placeholder="Text input placeholder"
            placeholderTextColor="#8A929B"
          />
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Text area placeholder"
            placeholderTextColor="#8A929B"
            multiline
            numberOfLines={4}
          />
          <View style={styles.switchContainer}>
            <Text style={styles.p}>Toggle Switch</Text>
            <Switch
              trackColor={{ false: '#767577', true: '#81b0ff' }}
              thumbColor={isEnabled ? '#f5dd4b' : '#f4f3f4'}
              ios_backgroundColor="#3e3e3e"
              onValueChange={toggleSwitch}
              value={isEnabled}
            />
          </View>
        </GlassmorphicCard>

        <Text style={styles.h2}>Lists</Text>
        <GlassmorphicCard>
            <Text style={styles.listItem}>• List item one</Text>
            <Text style={styles.listItem}>• List item two</Text>
            <Text style={styles.listItem}>• List item three</Text>
        </GlassmorphicCard>

        <Text style={styles.h2}>Icons</Text>
        <GlassmorphicCard>
            <View style={styles.iconContainer}>
                <FontAwesome5 name="home" size={24} color="#E6EDF3" />
                <FontAwesome5 name="user" size={24} color="#E6EDF3" />
                <FontAwesome5 name="cog" size={24} color="#E6EDF3" />
                <FontAwesome5 name="check-circle" size={24} color="#3FB950" />
                <FontAwesome5 name="exclamation-triangle" size={24} color="#F85149" />
            </View>
        </GlassmorphicCard>

        <Text style={styles.h2}>Images</Text>
        <GlassmorphicCard>
            <Image 
                source={{ uri: 'https://picsum.photos/seed/asap/400/200' }}
                style={styles.image}
            />
        </GlassmorphicCard>
        
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0D1117',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  glassmorphicCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  h1: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#E6EDF3',
  },
  h2: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    marginTop: 20,
    color: '#E6EDF3',
  },
  h3: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#E6EDF3',
  },
    h4: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: '#E6EDF3',
  },
  h5: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
    color: '#E6EDF3',
  },
  h6: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    color: '#E6EDF3',
  },
  p: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 10,
    color: '#C9D1D9',
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonPrimary: {
    backgroundColor: 'rgba(45, 128, 255, 0.5)',
  },
  buttonPrimaryText: {
    color: '#FFFFFF',
  },
    buttonSecondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  buttonSecondaryText: {
    color: '#E6EDF3',
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginTop: 10,
    color: '#E6EDF3',
  },
  textArea: {
      height: 100,
      textAlignVertical: 'top',
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  listItem: {
    marginBottom: 8,
    paddingLeft: 10,
    color: '#C9D1D9',
  },
  iconContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  image: {
      width: '100%',
      height: 200,
      borderRadius: 16,
  }
});

export default DesignSpecScreen;
