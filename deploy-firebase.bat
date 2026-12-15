@echo off
firebase use rafeq-8bac9
firebase deploy --only hosting,firestore:rules,firestore:indexes
pause
