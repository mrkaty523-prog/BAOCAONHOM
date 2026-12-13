/**
 * Bản web được Metro chọn thay bản native: overlay splash trả về rỗng, còn AnimatedIcon ghép
 * nền CSS với ảnh logo/quầng sáng. Khi các lớp được mount, keyframe của từng lớp tự chạy.
 */
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { Keyframe, Easing } from 'react-native-reanimated';

import classes from './animated-icon.module.css';

// Thời lượng riêng của hiệu ứng web; bản native có nhịp animation khác.
const DURATION = 300;


/** Lớp phủ splash trên web; dùng thời điểm layout để điều phối ẩn splash hệ thống và animation. */
export function AnimatedSplashOverlay() {
  // Web không dùng splash overlay của native; Expo vẫn gọi cùng tên component theo nền tảng.
  return null;
}


// Nền icon nảy từ tâm khi component được gắn vào DOM.
const keyframe = new Keyframe({
  0: {
    transform: [{ scale: 0 }],
  },
  60: {
    transform: [{ scale: 1.2 }],
    easing: Easing.elastic(1.2),
  },
  100: {
    transform: [{ scale: 1 }],
    easing: Easing.elastic(1.2),
  },
});


// Logo chỉ hiện sau nhịp nền để tạo hiệu ứng xuất hiện theo lớp.
const logoKeyframe = new Keyframe({
  0: {
    opacity: 0,
  },
  60: {
    transform: [{ scale: 1.2 }],
    opacity: 0,
    easing: Easing.elastic(1.2),
  },
  100: {
    transform: [{ scale: 1 }],
    opacity: 1,
    easing: Easing.elastic(1.2),
  },
});


// Quầng sáng xoay, phóng nhẹ rồi tiếp tục quay làm lớp trang trí phía sau.
const glowKeyframe = new Keyframe({
  0: {
    transform: [{ rotateZ: '-180deg' }, { scale: 0.8 }],
    opacity: 0,
  },
  [DURATION / 1000]: {
    transform: [{ rotateZ: '0deg' }, { scale: 1 }],
    opacity: 1,
    easing: Easing.elastic(0.7),
  },
  100: {
    transform: [{ rotateZ: '7200deg' }],
  },
});


/** Component icon dành cho web; nền dùng CSS module còn logo/quầng sáng dùng ảnh Expo. */
export function AnimatedIcon() {
  // Nền CSS và hai lớp ảnh được thêm cùng lúc; mỗi lớp có keyframe riêng để tạo hiệu ứng xuất hiện.
  return (
    <View style={styles.iconContainer}>
      <Animated.View entering={glowKeyframe.duration(60 * 1000 * 4)} style={styles.glow}>
        <Image style={styles.glow} source={require('@/assets/images/logo-glow.png')} />
      </Animated.View>

      <Animated.View style={styles.background} entering={keyframe.duration(DURATION)}>
        <div className={classes.expoLogoBackground} />
      </Animated.View>

      <Animated.View style={styles.imageContainer} entering={logoKeyframe.duration(DURATION)}>
        <Image style={styles.image} source={require('@/assets/images/expo-logo.png')} />
      </Animated.View>
    </View>
  );
}


// Bố trí ba lớp icon theo tâm; CSS nền web được áp lên div con bên trong background.
const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
    zIndex: 1000,
    position: 'absolute',
    top: 128 / 2 + 138,
  },
  imageContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  glow: {
    width: 201,
    height: 201,
    position: 'absolute',
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 128,
    height: 128,
  },
  image: {
    position: 'absolute',
    width: 76,
    height: 71,
  },
  background: {
    width: 128,
    height: 128,
    position: 'absolute',
  },
});
