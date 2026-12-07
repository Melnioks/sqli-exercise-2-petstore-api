function removeApiSteps(steps) {
  for (let index = steps.length - 1; index >= 0; index--) {
    const step = steps[index];
    if (step.category === 'pw:api') {
      steps.splice(index, 1);
    } else {
      removeApiSteps(step.steps);
    }
  }
}

export default class ReportPrivacy {
  onTestEnd(_test, result) {
    // Implicit API steps include complete URLs. Keep the named checks and their errors.
    removeApiSteps(result.steps);
  }
}
