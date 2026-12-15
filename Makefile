.PHONY: generate validate generate-swift generate-kotlin

generate:
	./scripts/generate.sh all

validate:
	./scripts/generate.sh validate

generate-swift:
	./scripts/generate.sh swift

generate-kotlin:
	./scripts/generate.sh kotlin
