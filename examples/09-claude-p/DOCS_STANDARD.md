# Tool documentation standard

The model sees the docstring and the parameter descriptions of a tool: they are part of its interface. So every function,
that a server gives the model as a tool has:

1. A first docstring line: what the function does, in one sentence.
2. “When to use” (or `When to use`): when to call the function and when not to.
3. A description of each parameter: what it is, its format, its edge values. Either of two ways works:
   an `Args:` section in the docstring or `Field(description=...)` on the parameter in the signature.
4. “Example” (or `Examples`): a call and its result in the format of doctest.

If the docstring has `Returns:`, it says what exactly the function returns.

An issue is a function with no docstring or missing one of parts 2–4.
A function without parameters needs no parameter descriptions.
The line number in an issue is the line where the function is declared (`def`).
