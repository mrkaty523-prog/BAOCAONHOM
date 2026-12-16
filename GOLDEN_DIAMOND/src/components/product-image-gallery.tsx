/* eslint-disable react-hooks/immutability -- Reanimated shared values are mutated by gesture worklets. */
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors } from '@/components/ui';
import { resolveImageUrl } from '@/services/api';

const AnimatedImage = Animated.createAnimatedComponent(Image);

type ProductImageGalleryProps = {
  images: string[];
  height?: number;
};

export function ProductImageGallery({ images, height = 330 }: ProductImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [viewerVisible, setViewerVisible] = useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const viewportWidth = Math.min(windowWidth - 40, 620);
  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const resetZoom = useCallback(() => {
    scale.value = withSpring(1);
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
    setZoomed(false);
  }, [scale, translateX, translateY]);

  const showIndex = useCallback((index: number) => {
    setActiveIndex((index + images.length) % images.length);
    resetZoom();
  }, [images.length, resetZoom]);

  const moveBy = useCallback((step: number) => {
    setActiveIndex((current) => (current + step + images.length) % images.length);
    resetZoom();
  }, [images.length, resetZoom]);

  useEffect(() => {
    if (images.length < 2 || zoomed || viewerVisible) return;
    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % images.length);
      scale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
    }, 4000);
    return () => clearInterval(timer);
  }, [images.length, scale, translateX, translateY, zoomed, viewerVisible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.max(1, Math.min(event.scale, 4));
    })
    .onEnd(() => {
      if (scale.value <= 1.02) {
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
      runOnJS(setZoomed)(scale.value > 1.02);
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onUpdate((event) => {
      if (scale.value <= 1.02) return;
      const maxX = (viewportWidth * (scale.value - 1)) / 2;
      const maxY = (height * (scale.value - 1)) / 2;
      translateX.value = Math.max(-maxX, Math.min(maxX, event.translationX));
      translateY.value = Math.max(-maxY, Math.min(maxY, event.translationY));
    })
    .onEnd((event) => {
      if (scale.value > 1.02) return;
      if (event.translationX < -50) runOnJS(moveBy)(1);
      else if (event.translationX > 50) runOnJS(moveBy)(-1);
    });

  const tap = Gesture.Tap().onEnd((_event, success) => {
    if (success) runOnJS(setViewerVisible)(true);
  });
  const gesture = Gesture.Simultaneous(pinch, pan, tap);
  const activeImage = images[activeIndex] ?? images[0];

  return (
    <View style={styles.gallery}>
      <GestureDetector gesture={gesture}>
        <View style={[styles.stage, { height }]}>
          <AnimatedImage
            source={{ uri: resolveImageUrl(activeImage) }}
            contentFit="contain"
            transition={180}
            style={[StyleSheet.absoluteFill, styles.image, animatedStyle]}
          />
          {images.length > 1 && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh trước"
                onPress={() => showIndex(activeIndex - 1)}
                style={[styles.arrow, styles.previousArrow]}
              >
                <Text style={styles.arrowText}>‹</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh tiếp theo"
                onPress={() => showIndex(activeIndex + 1)}
                style={[styles.arrow, styles.nextArrow]}
              >
                <Text style={styles.arrowText}>›</Text>
              </Pressable>
              <Text style={styles.counter}>{activeIndex + 1} / {images.length}</Text>
            </>
          )}
          <Text style={styles.hint}>
            {zoomed ? 'Vuốt ảnh để xem chi tiết · Chụm để thu nhỏ' : 'Chạm để xem ảnh lớn · Vuốt để xem ảnh khác'}
          </Text>
        </View>
      </GestureDetector>
      {images.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbnails}>
          {images.map((image, index) => (
            <Pressable
              key={`${image}-${index}`}
              accessibilityRole="button"
              accessibilityLabel={`Xem ảnh ${index + 1}`}
              accessibilityState={{ selected: activeIndex === index }}
              onPress={() => showIndex(index)}
              style={[styles.thumbnail, activeIndex === index && styles.thumbnailActive]}
            >
              <Image source={{ uri: resolveImageUrl(image) }} contentFit="cover" style={styles.thumbnailImage} />
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Modal
        visible={viewerVisible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setViewerVisible(false)}
      >
        <View style={styles.viewer}>
          <Image
            source={{ uri: resolveImageUrl(activeImage) }}
            contentFit="contain"
            style={styles.viewerImage}
            accessibilityLabel={`Ảnh sản phẩm ${activeIndex + 1} trên ${images.length}`}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng xem ảnh"
            onPress={() => setViewerVisible(false)}
            style={styles.closeViewer}
          >
            <Text style={styles.viewerControlText}>×</Text>
          </Pressable>
          {images.length > 1 && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh trước"
                onPress={() => moveBy(-1)}
                style={[styles.viewerArrow, styles.viewerPrevious]}
              >
                <Text style={styles.viewerControlText}>‹</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh tiếp theo"
                onPress={() => moveBy(1)}
                style={[styles.viewerArrow, styles.viewerNext]}
              >
                <Text style={styles.viewerControlText}>›</Text>
              </Pressable>
              <Text style={styles.viewerCounter}>{activeIndex + 1} / {images.length}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.viewerThumbnails}
                contentContainerStyle={styles.viewerThumbnailContent}
              >
                {images.map((image, index) => (
                  <Pressable
                    key={`${image}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Xem ảnh ${index + 1}`}
                    accessibilityState={{ selected: activeIndex === index }}
                    onPress={() => showIndex(index)}
                    style={[styles.viewerThumbnail, activeIndex === index && styles.viewerThumbnailActive]}
                  >
                    <Image source={{ uri: resolveImageUrl(image) }} contentFit="cover" style={styles.thumbnailImage} />
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { width: '100%', gap: 10 },
  stage: { width: '100%', overflow: 'hidden', backgroundColor: colors.paleGold, borderRadius: 4 },
  image: { backgroundColor: colors.paleGold },
  arrow: {
    position: 'absolute',
    top: '45%',
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(32,28,22,0.68)',
  },
  previousArrow: { left: 10 },
  nextArrow: { right: 10 },
  arrowText: { color: '#FFFFFF', fontSize: 28, lineHeight: 32 },
  counter: {
    position: 'absolute',
    right: 10,
    top: 10,
    color: '#FFFFFF',
    backgroundColor: 'rgba(32,28,22,0.68)',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 11,
  },
  hint: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    color: '#FFFFFF',
    backgroundColor: 'rgba(32,28,22,0.68)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 10,
  },
  thumbnails: { gap: 8, paddingVertical: 2 },
  thumbnail: { width: 58, height: 58, overflow: 'hidden', borderRadius: 4, borderWidth: 1, borderColor: colors.line },
  thumbnailActive: { borderWidth: 2, borderColor: colors.gold },
  thumbnailImage: { width: '100%', height: '100%', backgroundColor: colors.paleGold },
  viewer: { flex: 1, backgroundColor: '#0B0907', alignItems: 'center', justifyContent: 'center' },
  viewerImage: { width: '100%', height: '100%' },
  closeViewer: { position: 'absolute', top: 42, right: 18, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(32,28,22,0.78)' },
  viewerArrow: { position: 'absolute', top: '48%', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(32,28,22,0.72)' },
  viewerPrevious: { left: 16 },
  viewerNext: { right: 16 },
  viewerControlText: { color: '#FFFFFF', fontSize: 30, lineHeight: 34 },
  viewerCounter: { position: 'absolute', top: 52, left: 18, color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  viewerThumbnails: { position: 'absolute', bottom: 24, width: '100%', maxHeight: 62 },
  viewerThumbnailContent: { justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  viewerThumbnail: { width: 54, height: 54, overflow: 'hidden', borderRadius: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  viewerThumbnailActive: { borderWidth: 2, borderColor: colors.gold },
});
