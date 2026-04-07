
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[\w!#$%&'*+\-\/=?\^_`{\|}~]+(?:\.[\w!#$%&'*+\-\/=?\^_`{\|}~]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
  return emailRegex.test(email);
};
