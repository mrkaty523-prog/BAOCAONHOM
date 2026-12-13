/**
 * Nơi gọi truyền href và props của Link. Web để Expo Router mở liên kết tab mới;
 * native chặn hành vi mặc định rồi chờ trình duyệt trong ứng dụng mở đúng URL.
 */
import { Href, Link } from 'expo-router';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { type ComponentProps } from 'react';


/** Props của Expo Router Link, giữ kiểu route và bắt buộc địa chỉ đích là chuỗi. */
type Props = Omit<ComponentProps<typeof Link>, 'href'> & { href: Href & string };


/** Link ngoài: mở tab mới trên web, dùng trình duyệt trong ứng dụng trên thiết bị native. */
export function ExternalLink({ href, ...rest }: Props) {
  return (
    <Link
      target="_blank"
      {...rest}
      href={href}
      onPress={async (event) => {
        if (process.env.EXPO_OS !== 'web') {
          // Trên điện thoại ngăn Link tự điều hướng rồi mở cùng URL bằng trình duyệt trong ứng dụng.
          event.preventDefault();
          await openBrowserAsync(href, {
            presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
          });
        }
      }}
    />
  );
}
