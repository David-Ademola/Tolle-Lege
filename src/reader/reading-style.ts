import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';
import { REM } from '@/theme/tokens';

/** About 62 characters per line of book text. */
const MEASURE_EM = 28;

export function useReadingStyle() {
  const { textSize, lineSpacing, sideMargin } = useSettings();
  const { colors } = useTheme();
  const fontSize = textSize * REM;
  return {
    fontSize,
    lineHeight: Math.round(fontSize * lineSpacing),
    sideMargin,
    maxWidth: fontSize * MEASURE_EM,
    colors,
  };
}

export type ReadingStyle = ReturnType<typeof useReadingStyle>;
