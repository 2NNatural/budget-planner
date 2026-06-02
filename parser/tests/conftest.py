import os
import sys

# Make the parser package importable as top-level modules (chase, normalize, ...).
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
