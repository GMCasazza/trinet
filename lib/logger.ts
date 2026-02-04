export default (str: string, ...args: any) => {
  if (process.env.DEBUG) {
    console.log(str, args ? args : undefined);
  }
};