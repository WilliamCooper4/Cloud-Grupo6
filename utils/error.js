//Erro de validação por campos não prênchidos
export const missingFieldsValidationError = (missingFields) => {
    const err = new Error("Missing required fields");
    err.status = 400;
    // convert array of missing fields to an object with field names as keys 
    err.errors = missingFields.map(field => (
        { [field.toLowerCase()]: `${field} is required` }
    ));
    return err;
};


//Erro de validação não defenido
export const validationError = (errors) => {
    const err = new Error("Validation failed");
    err.status = 400;
    err.errors = errors;
    return err;
};


//Erro 404 not found
export const notFoundError = (resorce, id) => {
  resorce = resorce.toLowerCase();

  const err = new Error("Resorce not found");
  err.status = 404;
  return err;
}


//erro generico 500
export const genericError = (message = "Internal server Error") => {
  const err = new Error(message);
  err.status = 500;
  return err;
};
