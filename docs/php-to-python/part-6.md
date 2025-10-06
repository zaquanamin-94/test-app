# Debugging & Testing in Python

This content aims to equip your team with essential skills in debugging using Python's built-in tools, implementing unit tests with popular testing frameworks, and understanding performance considerations in Python.

## Python Debugging Tools

### pdb (Python Debugger)

- **Overview**: `pdb` is Python's built-in interactive source code debugger that allows developers to set breakpoints, step through code, inspect variables, and evaluate expressions at runtime.

- **Key Features**: - Pause program execution at desired points. - Step through code line-by-line. - Inspect and modify variables during runtime.
- **Basic Commands**:
  - `break` or `b`: Set a breakpoint.
  - `continue` or `c`: Resume execution until the next breakpoint.
  - `step` or `s`: Execute the current line and stop at the first possible occasion.
  - `print` or `p`: Evaluate and print the expression.

### Logging Module:

- **Overview**: The `logging` module provides a flexible framework for emitting log messages from Python programs, offering a way to track events that happen when software runs.
  To streamline logging setup across the project, a global log configuration is define in log.py, where you can customize the logging format, level, handlers, and other settings using the features provided by the logging module.
- **Key Features**:
  - Different log levels: DEBUG, INFO, WARNING, ERROR, CRITICAL.
  - Configurable output formats and destinations (console, files, etc.).
- **Basic Usage**:

  ```python
    import logger

    logger.debug('This is a debug message')
    logger.info('This is an info message')
    logger.warning('This is a warning message')
    logger.error('This is an error message')
    logger.critical('This is a critical message')
  ```

## Unit Testing in Python

### unittest Framework:

- **Overview**: `unittest` is Python's built-in testing framework inspired by JUnit, supporting test automation, setup and teardown code, aggregation of tests, and independence from the reporting framework. citeturn0search9
- **Key Features**:

  - Test case creation by subclassing `unittest.TestCase`.
  - Setup and teardown methods: `setUp()` and `tearDown()`.
  - Assertions like `assertEqual()`, `assertTrue()`, `assertRaises()`, etc.
  - **Example**:

    ```python
    import unittest

    def add(a, b):
        return a + b

    class TestMathOperations(unittest.TestCase):
        def test_add(self):
            self.assertEqual(add(2, 3), 5)
            self.assertEqual(add(-1, 1), 0)

    if __name__ == '__main__':
        unittest.main()
    ```

### pytest Framework:

- **Overview**: `pytest` is a third-party testing framework known for its simplicity, scalability, and powerful features such as fixture support and parameterization. citeturn0search13
- **Key Features**:
  - Simple syntax without the need for boilerplate code.
  - Automatic test discovery.
  - Support for fixtures to manage test setup and teardown.
  - Rich plugin architecture.
- **Example**:

  ```python
     import pytest

     def add(a, b):
         return a + b

     def test_add():
         assert add(2, 3) == 5
         assert add(-1, 1) == 0

     if __name__ == '__main__':
         pytest.main()
  ```

### Comparison Between unittest and pytest:

- **unittest**:
  - Part of the Python Standard Library.
  - Follows the xUnit style, requiring more boilerplate code.
- **pytest**:
  - Requires installation of an external package.
  - Offers a more concise and intuitive syntax.
  - Provides advanced features like fixtures and plugins.

---

### **Python Debugging & Testing - Multiple Choice Assessment**

#### **1. Which of the following commands is used to set a breakpoint in Python's built-in debugger (`pdb`)?**

A) `pdb step`  
 B) `pdb run`  
 C) `break` or `b`  
 D) `continue` or `c`

#### **2. What is the primary purpose of the `logging` module in Python?**

A) To print debug messages to the console  
 B) To execute Python scripts faster  
 C) To track events and errors in an application through log messages  
 D) To automatically fix syntax errors in Python code

#### **3. Which of the following is an advantage of using `pytest` over `unittest`?**

A) `pytest` is included in the Python Standard Library  
 B) `pytest` requires more boilerplate code than `unittest`  
 C) `pytest` supports fixtures and automatic test discovery with a simpler syntax  
 D) `pytest` cannot be used for parameterized tests

#### **4. What is a major performance limitation of Python compared to compiled languages like C?**

A) Python does not support object-oriented programming  
 B) Python does not support multi-threading at all  
 C) Python is an interpreted language and is affected by the Global Interpreter Lock (GIL)  
 D) Python does not allow memory allocation

#### **5. Which tool can be used to profile a Python program and identify performance bottlenecks?**

A) `pytest`  
 B) `cProfile`  
 C) `logging`  
 D) `pdb`
