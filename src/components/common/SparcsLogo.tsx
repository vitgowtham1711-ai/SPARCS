import React from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface SparcsLogoProps {
  width?: number;
  height?: number;
  containerStyle?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
}

/**
 * Renders the official SPARCS logo image without modifying its proportions or colours.
 */
export function SparcsLogo({
  width = 200,
  height = 84,
  containerStyle,
  imageStyle,
}: SparcsLogoProps) {
  return (
    <View style={[styles.container, containerStyle]}>
      <Image
        source={require('../../assets/images/sparcs-logo.jpg')}
        style={[{ width, height }, imageStyle]}
        resizeMode="contain"
        accessibilityLabel="SPARCS official logo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
