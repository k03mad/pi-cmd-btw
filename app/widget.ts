import {type ExtensionContext, getMarkdownTheme} from '@earendil-works/pi-coding-agent';
import {
  Markdown,
  replaceControlCharacters,
  stripTerminalSequences,
  truncateToWidth,
} from '@earendil-works/pi-tui';

export const widgetKey = 'cmd-btw';

export const show = (
  {mode, ui}: ExtensionContext,
  question: string,
  text: string,
  color: 'dim' | 'error' = 'dim',
): void => {
  const title = `btw: ${replaceControlCharacters(stripTerminalSequences(question))}`;
  const body = stripTerminalSequences(text);

  if (mode !== 'tui') {
    ui.setWidget(widgetKey, [title, ...body.split('\n')]);
    return;
  }

  ui.setWidget(widgetKey, (_tui, theme) => {
    const answer = new Markdown(body, 0, 0, getMarkdownTheme());

    return {
      render(width: number): string[] {
        return [theme.fg(color, title), ...answer.render(width)].map(line =>
          truncateToWidth(line, width),
        );
      },
      invalidate: (): void => answer.invalidate(),
    };
  });
};
