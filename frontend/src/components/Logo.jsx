// Logo MTDD dạng chữ: tự chọn bản xanh cho nền sáng hoặc nền tối theo chế độ giao diện.
import lightLogo from '../assets/mtdd-wordmark-blue-light.svg';
import darkLogo from '../assets/mtdd-wordmark-blue-dark.svg';
import { useThemeMode } from './ThemeModeContext.jsx';

export default function Logo({ height = 28 }) {
  const { mode } = useThemeMode();
  const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return <img src={isDark ? darkLogo : lightLogo} alt="MTDD" style={{ height, width: 'auto' }} />;
}
