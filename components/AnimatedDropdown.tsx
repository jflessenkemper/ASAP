import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  Animated,
  useWindowDimensions,
  Modal,
  Platform,
} from 'react-native';
import AnimatedUnderline from './AnimatedUnderline';
import { COLORS, FONTS, SPACING } from '../constants/theme';

export interface DropdownItem {
  id: number;
  label: string;
}

interface AnimatedDropdownProps {
  items: DropdownItem[];
  selectedId: number | null;
  onSelect: (item: DropdownItem) => void;
  placeholder?: string;
}

export default function AnimatedDropdown({
  items,
  selectedId,
  onSelect,
  placeholder = 'Select...',
}: AnimatedDropdownProps) {
  const [open, setOpen] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const selectedItem = items.find((i) => i.id === selectedId);
  const dropdownRef = useRef<View>(null);
  const [dropdownLayout, setDropdownLayout] = useState({ x: 0, y: 0, width: 200, height: 0 });

  const maxDropdownHeight = windowHeight * 0.4;

  const handleSelect = (item: DropdownItem) => {
    onSelect(item);
    setOpen(false);
  };

  const handleToggle = () => {
    if (dropdownRef.current) {
      dropdownRef.current.measureInWindow((x, y, width, height) => {
        setDropdownLayout({ x, y: y + height, width, height });
        setOpen(!open);
      });
    } else {
      setOpen(!open);
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        ref={dropdownRef}
        style={styles.trigger}
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityLabel={selectedItem?.label ?? placeholder}
        accessibilityHint="Opens dropdown menu"
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.triggerText} numberOfLines={1}>
          {selectedItem?.label ?? placeholder}
        </Text>
        <Text style={styles.arrow}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      <AnimatedUnderline />

      {open && (
        <Modal
          transparent
          visible={open}
          animationType="fade"
          onRequestClose={() => setOpen(false)}
        >
          <Pressable style={styles.overlay} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close dropdown">
            <View
              style={[
                styles.dropdownList,
                {
                  maxHeight: maxDropdownHeight,
                  top: dropdownLayout.y,
                  left: dropdownLayout.x,
                  width: Math.max(dropdownLayout.width, 240),
                },
              ]}
            >
              <FlatList
                data={items}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                  <Pressable
                    style={[
                      styles.option,
                      item.id === selectedId && styles.optionSelected,
                    ]}
                    onPress={() => handleSelect(item)}
                    accessibilityRole="menuitem"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: item.id === selectedId }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        item.id === selectedId && styles.optionTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                )}
              />
            </View>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minWidth: 200,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  triggerText: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.text,
    flex: 1,
    marginRight: SPACING.sm,
  },
  arrow: {
    fontSize: 10,
    color: COLORS.accent,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  dropdownList: {
    position: 'absolute',
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 212, 0.3)',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.5,
          shadowRadius: 16,
          elevation: 8,
        }),
  },
  option: {
    paddingVertical: SPACING.sm + 4,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  optionSelected: {
    backgroundColor: 'rgba(0, 188, 212, 0.12)',
  },
  optionText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.text,
  },
  optionTextSelected: {
    color: COLORS.accent,
  },
});
