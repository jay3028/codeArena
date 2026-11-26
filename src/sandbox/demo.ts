// Phase 3 demo: compile a hardcoded C++ program and run it in the sandbox.
import { withProgram } from "./program.js";

const source = `
#include <iostream>
int main() {
  long long a, b;
  std::cin >> a >> b;
  std::cout << a + b << "\\n";
}
`;

await withProgram("cpp", source, async (compiled) => {
  if (!compiled.ok) {
    console.error(compiled.message);
    process.exitCode = 1;
    return;
  }
  console.log(await compiled.program.run("2 3\n", { timeLimitMs: 2000, memoryLimitMb: 256 }));
});
