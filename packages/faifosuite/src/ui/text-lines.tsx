import { Stack, Text } from 'faifo-design'

/** Words someone typed over several lines, such as a card's message, kept on those lines. */
export const textLines = (value: unknown) => {
  const lines = String(value ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
  return lines.length > 1 ? (
    <Stack gap="tight" items={lines.map((line) => <Text>{line || '\u00a0'}</Text>)} />
  ) : (
    (lines[0] ?? '')
  )
}
