const generatedUsername = /\b(?:qa|missing)-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi;

function maskFields(record, fields) {
  for (const field of fields) {
    if (typeof record?.[field] === 'string') {
      record[field] = record[field].replaceAll(generatedUsername, '{username}');
    }
  }
}

function maskError(error) {
  for (let current = error; current; current = current.cause) {
    maskFields(current, ['message', 'stack', 'snippet', 'value']);
  }
}

export default class ReportPrivacy {
  onStepBegin(_test, _result, step) {
    // Playwright puts HTTP request paths in the step subtitle.
    maskFields(step, ['title', 'subtitle']);
    maskFields(step.params, ['url']);
  }

  onStepEnd(_test, _result, step) {
    maskError(step.error);
  }

  onTestEnd(_test, result) {
    result.errors.forEach(maskError);
  }
}
