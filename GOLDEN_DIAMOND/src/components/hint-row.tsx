/**
 * Khi màn gọi render HintRow, props title/hint (hoặc giá trị mặc định) được chuyển thành
 * hai vùng chữ trong cùng một hàng. ThemedText/ThemedView lấy màu từ theme đang hoạt động.
 */
import type { ReactNode } from 'react';
import { View, StyleSheet } from 'react-native';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { Spacing } from '@/constants/theme';


/** Nội dung của một hàng gợi ý; hint nhận ReactNode để có thể truyền cả đoạn code/format. */
type HintRowProps = {
  title?: string;
  hint?: ReactNode;
};


/** Hàng trợ giúp hai cột: nhãn ở trái và nội dung gợi ý trong nền được chọn ở phải. */
export function HintRow({ title = 'Try editing', hint = 'app/index.tsx' }: HintRowProps) {
  return (
    <View style={styles.stepRow}>
      <ThemedText type="small">{title}</ThemedText>
      <ThemedView type="backgroundSelected" style={styles.codeSnippet}>
        <ThemedText themeColor="textSecondary">{hint}</ThemedText>
      </ThemedView>
    </View>
  );
}


// Hai style giữ tiêu đề và đoạn gợi ý trên cùng hàng, với snippet có nền/bo góc.
const styles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  codeSnippet: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
  },
});
