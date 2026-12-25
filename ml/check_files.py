import os

print("Files currently in this folder:")
for f in os.listdir("."):
    print("  ->", repr(f))