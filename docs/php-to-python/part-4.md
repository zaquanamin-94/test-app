# Python Core Syntax & Data Structures

## Python Core Syntax
   - **Variables and Data Types**:
     - **Dynamic Typing**: Unlike PHP's weak typing, Python uses dynamic typing, allowing variables to change types.
     - **Common Data Types**: `int`, `float`, `str`, `bool`, `None`.
   - **Indentation**:
     - **Significance**: Python uses indentation to define code blocks, replacing braces `{}` used in PHP.
     - **Best Practices**: Consistent use of 4 spaces per indentation level.
   - **Comments**:
     - **Single-line**: Use `#` for inline comments.
     - **Multi-line**: Triple quotes `'''` or `"""` can be used, though typically for docstrings.


## Control Flow
   - **Conditional Statements**:
     - **`if`, `elif`, `else`**: Similar to PHP's `if`, `elseif`, `else`.
   - **Loops**:
     - **`for` Loops**: Iterate over sequences like lists or strings.
     - **`while` Loops**: Execute as long as a condition is `True`.
   - **Loop Control Statements**:
     - **`break`**: Exit the loop prematurely.
     - **`continue`**: Skip the current iteration and proceed to the next.
     - **`pass`**: A null operation; useful as a placeholder, just like empty block `{}` in other languages.


## Functions
   - **Defining Functions**:
     - **Syntax**: Use the `def` keyword.
   - **Arguments and Parameters**:
     - **Positional and Keyword Arguments**: Flexibility in function calls.
     - **Default Parameters**: Similar to PHP's default arguments.
   - **Return Values**:
     - **Using `return`**: Functions return `None` by default if no `return` statement is present.

### **Understanding Arguments and Parameters in Python**  

In Python, **arguments** are values passed to a function when it is called, and **parameters** are variables that accept those values within the function definition. Python provides **flexibility** in handling arguments, allowing for **positional arguments**, **keyword arguments**, and **default parameters**.

---

### Positional Arguments
Positional arguments are passed in the order defined in the function. Their position **determines which value is assigned to which parameter**.

#### **Example: Positional Arguments**
```python
def greet(name, age):
    print(f"Hello, my name is {name} and I am {age} years old.")

# Calling the function with positional arguments
greet("Alice", 25)
```
#### **Output:**
```
Hello, my name is Alice and I am 25 years old.
```
Here, `"Alice"` is assigned to `name` and `25` to `age`, based on their positions.

#### **Incorrect Order Example**
If we pass the arguments in the wrong order:
```python
greet(25, "Alice")
```
#### **Output:**
```
Hello, my name is 25 and I am Alice years old.
```
Since Python assigns arguments based on **position**, this produces incorrect output.

### Keyword Arguments (Named Arguments)
Keyword arguments allow passing values using **parameter names**, making the function call **clearer** and **order-independent**.

#### **Example: Using Keyword Arguments**
```python
def greet(name, age):
    print(f"Hello, my name is {name} and I am {age} years old.")

# Calling the function with keyword arguments
greet(age=30, name="Bob")
```
#### **Output:**
```
Hello, my name is Bob and I am 30 years old.
```
By specifying `name="Bob"` and `age=30`, we **avoid confusion** caused by ordering mistakes.

### Default Parameters
Default parameters allow setting a **default value** for function parameters. If an argument is **not provided**, Python uses the default value.

#### **Example: Default Parameters**
```python
def greet(name="Guest", age=18):
    print(f"Hello, my name is {name} and I am {age} years old.")

# Calling function without arguments
greet()  # Uses default values

# Overriding one default argument
greet("Alice")

# Overriding both default arguments
greet("Charlie", 35)
```
#### **Output:**
```
Hello, my name is Guest and I am 18 years old.
Hello, my name is Alice and I am 18 years old.
Hello, my name is Charlie and I am 35 years old.
```
💡 **Default parameters are useful for optional arguments** where sensible defaults can prevent unnecessary errors.

### Mixing Positional, Keyword, and Default Parameters
You can mix all three types of arguments for more flexibility.

#### **Example: Mixing Different Argument Types**
```python
def book_ticket(name, destination="Paris", ticket_class="Economy"):
    print(f"{name} booked a {ticket_class} ticket to {destination}.")

# Using only positional arguments
book_ticket("Alice", "New York", "Business")

# Using a mix of positional and keyword arguments
book_ticket("Bob", ticket_class="First Class")

# Using only keyword arguments
book_ticket(name="Charlie", destination="London")
```
#### **Output:**
```
Alice booked a Business ticket to New York.
Bob booked a First Class ticket to Paris.
Charlie booked a Economy ticket to London.
```
💡 **Best Practice:** Use **keyword arguments** for clarity, especially when there are multiple optional parameters.

### PHP vs. Python: Default Arguments Comparison
Both PHP and Python allow default arguments, but their syntax differs:

#### **Default Arguments in PHP**
```php
function greet($name = "Guest", $age = 18) {
    echo "Hello, my name is $name and I am $age years old.";
}

// Calls
greet(); // Uses default values
greet("Alice"); // Overrides only $name
greet("Bob", 30); // Overrides both
```
Python follows a similar approach but uses **colons `:`** and **indentation** instead of **braces `{}`**, and variables surely don't need `$`.

### **🔹 Key Takeaways**
✅ **Positional arguments** require correct ordering.  
✅ **Keyword arguments** improve clarity and allow flexible ordering.  
✅ **Default parameters** provide fallback values, reducing errors.  
✅ **Mixing all argument types** allows maximum flexibility in function calls.  


## Data Structures
   - **Lists**:
     - **Definition**: Ordered, mutable sequences.
     - **Syntax**: Defined using square brackets `[]`.
     - **Methods**: `append()`, `remove()`, `pop()`, etc.
   - **Tuples**:
     - **Definition**: Ordered, immutable sequences.
     - **Syntax**: Defined using parentheses `()`.
   - **Sets**:
     - **Definition**: Unordered collections of unique elements.
     - **Syntax**: Defined using curly braces `{}` or the `set()` function.
   - **Dictionaries**:
     - **Definition**: Unordered collections of key-value pairs.
     - **Syntax**: Defined using curly braces `{}` with key-value pairs separated by colons.
     - **Methods**: `keys()`, `values()`, `items()`, etc.

## Comprehensions
   - **List Comprehensions**:
     - **Syntax**: `[expression for item in iterable if condition]`.
     - **Use Case**: Concise way to create lists.
     - **Example**: `[x**2 for x in range(9) if x % 2 == 0]`
   - **Dictionary and Set Comprehensions**:
     - **Syntax**:
       - **Dictionary**: `{key: value for item in iterable}`.
       - **Set**: `{expression for item in iterable}`.
       - **Examples**:
       ```python
       #dictionary
       words = ["apple", "banana", "cherry"]
       word_lengths = {word: len(word) for word in words}
       print(word_lengths)  # {'apple': 5, 'banana': 6, 'cherry': 6}
       #set
       text = "Hello World"
       unique_chars = {char.lower() for char in text if char.isalpha()}
       print(unique_chars)  # {'h', 'e', 'l', 'o', 'w', 'r', 'd'}
       ```

## Error Handling
   - **Exceptions**:
     - **`try` and `except` Blocks**: Handle exceptions gracefully.
     - **`else` and `finally`**: Additional clauses for `try` blocks.
   - **Common Exceptions**:
     - **`ValueError`**, **`TypeError`**, **`KeyError`**, etc.


---

### **Recommended Resources & Tutorials**

- **Python Official Documentation**:
  - **Control Flow**: [Python Control Flow Tools](https://docs.python.org/3/tutorial/controlflow.html)
  - **Data Structures**: [Python Data Structures](https://docs.python.org/3/tutorial/datastructures.html)
- **GeeksforGeeks**:
  - **Data Structures**: [Python Data Structures](https://www.geeksforgeeks.org/python-data-structures/)
  - **Control Flow**: [Python If Else Statements](https://www.geeksforgeeks.org/python-if-else/)
- **Real Python**:
  - **Data Structures**: [Common Python Data Structures](https://realpython.com/python-data-structures/)


---

### **Python Core Syntax & Data Structures - Multiple Choice Assessment**

#### **1. What is the correct way to define a function in Python?**  
   A) `def myFunction {}`  
   B) `function myFunction()`  
   C) `def myFunction():`  
   D) `func myFunction():`    

#### **2. Which of the following Python data structures is immutable?**  
   A) List  
   B) Dictionary  
   C) Tuple  
   D) Set  

#### **3. What will the following code output?**  
   ```python
   my_list = [1, 2, 3, 4]
   my_list.append(5)
   print(my_list)
   ```
   A) `[1, 2, 3, 4]`  
   B) `[1, 2, 3, 4, 5]`  
   C) `(1, 2, 3, 4, 5)`  
   D) `{1, 2, 3, 4, 5}`  

#### **4. Which of the following is the correct syntax for a dictionary comprehension?**  
   A) `{key, value for key, value in iterable}`  
   B) `{key: value for key, value in iterable}`  
   C) `[key: value for key, value in iterable]`  
   D) `{key = value for key, value in iterable}`  


#### **5. What happens if an exception occurs inside a `try` block without a corresponding `except` block?**  
   A) The program continues execution  
   B) The program crashes with an error  
   C) Python automatically handles the exception  
   D) The exception is ignored  