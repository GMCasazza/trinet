// generate a random password
export const generatePassword = (length: number): string => {
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const numbers = '1234567890'.split('');
  const symbols = '#$%&*.?@_'.split('');
  const a: string[] = []; 
  const b: string[] = []; 
  const c: string[] = []; 

  const numLetters = length - 4;
  for (let i = 0; i < numLetters; i++) {
    const j = Math.floor(Math.random() * letters.length);
    a[i] = letters[j];
  }

  const numNumbers = 2;
  for (let i = 0; i < numNumbers; i++) {
    const j = Math.floor(Math.random() * numbers.length);
    b[i] = numbers[j];
  }

  const numSymbols = 2;
  for (let i = 0; i < numSymbols; i++) {
    const j = Math.floor(Math.random() * symbols.length);
    c[i] = symbols[j];
  }

  return a.join('') + b.join('') + c.join('');
};