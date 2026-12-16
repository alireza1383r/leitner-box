export function evaluateWrittenAnswer(
  userInput: string,
  expectedAnswer: string
): boolean {
  return userInput.trim() === expectedAnswer.trim();
}