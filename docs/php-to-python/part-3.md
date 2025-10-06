# Understanding Python Package Management

Python’s package management system allows developers to easily install, update, and manage libraries and dependencies for their projects. It ensures that applications can run with the correct versions of libraries, avoiding compatibility issues. Below, we explore **packages and modules**, **Python’s package repository (PyPI)**, **common package management tools**, and **best practices for dependency management**.  

---

### Python Packages and Modules

Python organises reusable code into **modules** and **packages**:  

- **Modules**: Individual `.py` files that contain Python code, such as functions, classes, and variables.  
- **Packages**: Collections of multiple modules contained within a directory. A package typically includes an `__init__.py` file to mark it as a package.  

**Example of a module (`math_utils.py`)**:  
```python
def add(a, b):
    return a + b
```

**Example of a package structure**:
```
my_project/
│── my_package/
│   ├── __init__.py
│   ├── math_utils.py
│   ├── string_utils.py
```
Packages allow developers to **organise code efficiently** and reuse it across projects.  


### The Python Package Index (PyPI)  

PyPI (Python Package Index) is the official repository of third-party Python packages. Developers can find and install thousands of open-source libraries hosted on **[https://pypi.org/](https://pypi.org/)**.  

- **Installing a package from PyPI**:
  ```bash
  pip install requests
  ```
- **Searching for a package**:
  Visit [PyPI](https://pypi.org/) and use the search bar to find available libraries.  

PyPI ensures that developers can **leverage existing solutions** rather than reinventing common functionalities.  


### Package Management Tools in Python  

There are several tools available for managing dependencies in Python:  

#### **🔹 pip (Python’s Default Package Manager)**  
`pip` is Python’s built-in package manager, used to install and manage dependencies from PyPI.  

- **Install a package**:
  ```bash
  pip install flask
  ```
- **List installed packages**:
  ```bash
  pip list
  ```
- **Freeze dependencies into a file**:
  ```bash
  pip freeze > requirements.txt
  ```
- **Install dependencies from a file**:
  ```bash
  pip install -r requirements.txt
  ```

#### **🔹 Conda (Popular in Data Science)**  
Conda is a package manager designed for Python and other languages, widely used in machine learning and data science.  

- **Install Conda (via Anaconda or Miniconda)**:  
  [Download here](https://docs.conda.io/en/latest/miniconda.html)  

- **Install a package with Conda**:  
  ```bash
  conda install numpy
  ```
- **Create an isolated environment with Conda**:  
  ```bash
  conda create --name my_env python=3.9
  ```

#### **🔹 Poetry (Modern Dependency and Package Manager)**  
Poetry is a dependency manager that simplifies project setup and ensures package consistency.  

- **Install Poetry**:
  ```bash
  pip install poetry
  ```
- **Create a new project**:
  ```bash
  poetry new my_project
  ```
- **Add a dependency**:
  ```bash
  poetry add requests
  ```

Poetry replaces `requirements.txt` with `pyproject.toml`, which provides a structured way to manage dependencies and package metadata.  


### Best Practices for Dependency Management

Proper dependency management prevents conflicts and ensures **project reproducibility**.  

#### **🔹 Use Virtual Environments**  
A virtual environment isolates project dependencies, preventing conflicts with system-wide Python packages.  

- **Create a virtual environment using `venv`**:  
  ```bash
  python -m venv my_env
  ```
- **Activate the environment**:  
  - **Windows**: `my_env\Scripts\activate`
  - **macOS/Linux**: `source my_env/bin/activate`

Once activated, any installed dependencies are specific to that project.  

#### **🔹 Use Lock Files for Version Consistency**  
Lock files ensure that dependencies remain the same across different environments:  
- `requirements.txt` – Used with `pip` to define dependencies.  
- `Pipfile.lock` – Used by `pipenv` to lock dependency versions.  
- `poetry.lock` – Used by `Poetry` to maintain dependency consistency.  

#### **🔹 Verify and Update Dependencies Securely**  
- Use **trusted sources** like PyPI to install packages.  
- Regularly update dependencies with:  
  ```bash
  pip install --upgrade package_name
  ```
- Check for known vulnerabilities in dependencies using:  
  ```bash
  pip list --outdated
  ```

---

### **5. Practical Example: Setting Up a Python Project with Poetry**  

1️⃣ **Install Poetry**:  
```bash
pip install poetry
```

2️⃣ **Create a new project**:  
```bash
poetry new my_project
cd my_project
```

3️⃣ **Add dependencies**:  
```bash
poetry add requests pandas
```

4️⃣ **Activate the virtual environment**:  
```bash
poetry shell
```

5️⃣ **Run the project**:  
```bash
python main.py
```

With **Poetry**, dependencies are stored in `pyproject.toml`, ensuring **better project structure and reproducibility**.  

---

### **Key Takeaways**  

✅ **Modules** are single `.py` files, while **packages** are directories containing multiple modules.  
✅ **PyPI** is the official repository for third-party Python packages.  
✅ **pip** is the standard package manager, while **Conda** and **Poetry** offer more advanced dependency management.  
✅ **Virtual environments** prevent dependency conflicts.  
✅ **Lock files** ensure consistent dependency versions across different systems.  

By following these best practices, you can effectively manage dependencies, maintain clean Python environments, and **avoid compatibility issues in your projects**. 🚀

---

### **Package Management in Python - Multiple Choice Assessment**

#### **1. What is the default package manager for Python?**  
   A) npm  
   B) Composer  
   C) pip  
   D) Conda  

#### **2. What is the primary function of a `requirements.txt` file?**  
   A) To store Python script configurations  
   B) To list and manage project dependencies  
   C) To install system-level dependencies  
   D) To create virtual environments  


#### **3. What is an advantage of using Poetry over pip?**  
   A) Poetry supports JavaScript package management  
   B) Poetry combines dependency management and packaging  
   C) Poetry is the only package manager that works in virtual environments  
   D) Poetry does not require an internet connection  

#### **4. What is the purpose of a virtual environment in Python?**  
   A) To speed up Python code execution  
   B) To manage dependencies in an isolated project space  
   C) To automatically upgrade all packages  
   D) To allow Python code to run on any operating system  


#### **5. Which command is used to create a virtual environment in Python?**  
   A) `pip install virtualenv`  
   B) `python -m venv myenv`  
   C) `conda create --name myenv`  
   D) `poetry install myenv`  
